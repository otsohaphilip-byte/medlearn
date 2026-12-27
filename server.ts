import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";
import {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_IMAGE_MIMES,
  DAILY_LIMIT,
  getNairobiDateKey,
  getNextNairobiMidnightIso,
  MAX_AUDIO_BASE64_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_IMAGE_BASE64_LENGTH,
  MAX_QUESTION_LENGTH,
  normalizeBase64Media,
  normalizeMimeType,
  parseDriveFolderHtml,
  sanitizeCourse,
  sanitizeSubject,
  SYSTEM_INSTRUCTION,
  TUTOR_TIMEOUT_MS,
  type DriveItem,
} from "./functions/api/_shared.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_DRIVE_ID = /^[a-zA-Z0-9_-]{10,64}$/;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const quotaStore = new Map<string, number>();
const driveCache = new Map<string, { expiresAt: number; payload: { items: DriveItem[]; systems: Array<{ name: string; count: number }>; total: number } }>();

function sanitizeClientKey(req: express.Request): string {
  const headerToken = req.header("x-student-session")?.trim() ?? "";
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(headerToken)) {
    return `sess:${headerToken}`;
  }
  const forwarded = req.headers["x-forwarded-for"];
  const rawIp =
    typeof forwarded === "string"
      ? forwarded.split(",")[0].trim()
      : req.socket.remoteAddress || "unknown";
  return `ip:${rawIp}`;
}

function pruneOldQuotaRecords(todayKey: string): void {
  const prefix = `${todayKey}|`;
  for (const key of quotaStore.keys()) {
    if (!key.startsWith(prefix)) {
      quotaStore.delete(key);
    }
  }
}

function getQuotaSnapshot(clientKey: string) {
  const dateKey = getNairobiDateKey();
  pruneOldQuotaRecords(dateKey);
  const used = quotaStore.get(`${dateKey}|${clientKey}`) ?? 0;
  return {
    limit: DAILY_LIMIT,
    used,
    remaining: Math.max(0, DAILY_LIMIT - used),
    dateKey,
    resetsAt: getNextNairobiMidnightIso(),
  };
}

function incrementQuota(clientKey: string) {
  const dateKey = getNairobiDateKey();
  const key = `${dateKey}|${clientKey}`;
  const next = Math.min(DAILY_LIMIT, (quotaStore.get(key) ?? 0) + 1);
  quotaStore.set(key, next);
  return {
    limit: DAILY_LIMIT,
    used: next,
    remaining: Math.max(0, DAILY_LIMIT - next),
    dateKey,
    resetsAt: getNextNairobiMidnightIso(),
  };
}

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

function normalizeHistory(raw: unknown): IncomingHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is IncomingHistoryItem => {
      if (!item || typeof item !== "object") return false;
      const role = (item as Record<string, unknown>).role;
      const content = (item as Record<string, unknown>).content;
      return (
        (role === "user" || role === "assistant") &&
        typeof content === "string" &&
        content.trim().length > 0
      );
    })
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 1200),
    }));
}

interface MediaPayload {
  audio?: { data: string; mime_type: string };
  image?: { data: string; mime_type: string };
}

type InteractionContentBlock =
  | { type: "text"; text: string }
  | { type: "audio"; data: string; mime_type: string }
  | { type: "image"; data: string; mime_type: string };

async function callGeminiTutor(
  question: string,
  course: string,
  subject: string,
  history: IncomingHistoryItem[],
  media: MediaPayload = {}
): Promise<string> {
  const contextPrefix = `[Course: ${course} | Subject: ${subject}]\n`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TUTOR_TIMEOUT_MS);

  try {
    const userContent: InteractionContentBlock[] = [];
    if (media.audio) {
      userContent.push({
        type: "audio",
        data: media.audio.data,
        mime_type: media.audio.mime_type,
      });
    }
    if (media.image) {
      userContent.push({
        type: "image",
        data: media.image.data,
        mime_type: media.image.mime_type,
      });
    }

    const fallbackPrompt =
      media.audio && media.image
        ? "Listen carefully to my voice note and examine the attached image, then explain clearly like a teacher for a KMTC student."
        : media.audio
          ? "Listen carefully to my voice note and answer my question clearly like a teacher for a KMTC student."
          : "Examine this image carefully and explain what it shows clearly like a teacher for a KMTC student.";

    userContent.push({
      type: "text",
      text: `${contextPrefix}${question || fallbackPrompt}`,
    });

    const input =
      history.length === 0 && !media.audio && !media.image
        ? `${contextPrefix}${question}`
        : [
            ...history.map((msg) => ({
              type: (msg.role === "user" ? "user_input" : "model_output") as
                | "user_input"
                | "model_output",
              content: [{ type: "text" as const, text: msg.content }],
            })),
            {
              type: "user_input" as const,
              content: userContent,
            },
          ];

    const interaction = await ai.interactions.create(
      {
        model: "gemini-3.5-flash-lite",
        input,
        system_instruction: SYSTEM_INSTRUCTION,
        generation_config: {
          thinking_level: "minimal",
        },
        store: false,
      },
      { signal: controller.signal }
    );

    const answerText = interaction.output_text?.trim();
    if (!answerText) {
      throw new Error("Empty model output received.");
    }
    return answerText;
  } finally {
    clearTimeout(timeoutId);
  }
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "15mb" }));

  app.get("/api/tutor/quota", (req, res) => {
    const clientKey = sanitizeClientKey(req);
    res.json(getQuotaSnapshot(clientKey));
  });

  app.get("/api/drive", async (req, res) => {
    const rawIds = String(req.query.folderIds || req.query.folderId || "");
    const folderIds = Array.from(
      new Set(
        rawIds
          .split(",")
          .map((s) => s.trim())
          .filter((s) => VALID_DRIVE_ID.test(s))
      )
    ).slice(0, 8);

    if (folderIds.length === 0) {
      res.status(400).json({ error: "Missing valid folderId parameter." });
      return;
    }

    const cacheKey = [...folderIds].sort().join(",");
    const cached = driveCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      const results = await Promise.all(
        folderIds.map(async (id) => {
          const response = await fetch(
            `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#list`,
            {
              headers: { "User-Agent": "Mozilla/5.0 MediStudyKE/2.0" },
            }
          );
          if (!response.ok) return [] as DriveItem[];
          const html = await response.text();
          return parseDriveFolderHtml(html, id);
        })
      );

      const seen = new Set<string>();
      const items: DriveItem[] = [];
      for (const group of results) {
        for (const item of group) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            items.push(item);
          }
        }
      }

      items.sort((a, b) => {
        if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;
        return a.title.localeCompare(b.title);
      });

      const systemCounts: Record<string, number> = {};
      for (const item of items) {
        systemCounts[item.system] = (systemCounts[item.system] || 0) + 1;
      }

      const systems = Object.entries(systemCounts)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name, count]) => ({ name, count }));

      const payload = { items, systems, total: items.length };
      driveCache.set(cacheKey, {
        expiresAt: Date.now() + 5 * 60 * 1000,
        payload,
      });
      res.json(payload);
    } catch (err) {
      console.error("Drive listing failed:", err);
      res.status(502).json({
        error: "Unable to load notes list right now. You can still open the Drive folder directly.",
      });
    }
  });

  const handleChatPost: express.RequestHandler = async (req, res) => {
    const clientKey = sanitizeClientKey(req);
    const snapshot = getQuotaSnapshot(clientKey);

    if (snapshot.remaining <= 0) {
      res.status(429).json({
        error:
          "You have reached your 200 free questions for today. Your counter resets at midnight (EAT). Feel free to browse the Nursing and Clinical Medicine notes while you wait.",
        ...snapshot,
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawQuestion = typeof body.question === "string" ? body.question.trim() : "";
    const course = sanitizeCourse(body.course);
    const subject = sanitizeSubject(body.subject);
    const history = normalizeHistory(body.history);

    const hasAudioInput = typeof body.audio === "string" && body.audio.trim().length > 0;
    const hasImageInput = typeof body.image === "string" && body.image.trim().length > 0;
    const media: MediaPayload = {};

    if (hasAudioInput) {
      const audioMime = normalizeMimeType(body.audioMime) || "audio/webm";
      if (!ALLOWED_AUDIO_MIMES.has(audioMime)) {
        res.status(400).json({
          error: "Unsupported voice recording format. Please try recording again.",
          ...snapshot,
        });
        return;
      }
      const audioData = normalizeBase64Media(body.audio, MAX_AUDIO_BASE64_LENGTH);
      if (!audioData) {
        res.status(400).json({
          error: "Voice note is too large or invalid. Please record a shorter clip.",
          ...snapshot,
        });
        return;
      }
      media.audio = { data: audioData, mime_type: audioMime };
    }

    if (hasImageInput) {
      const imageMime = normalizeMimeType(body.imageMime) || "image/jpeg";
      if (!ALLOWED_IMAGE_MIMES.has(imageMime)) {
        res.status(400).json({
          error: "Unsupported image format. Please upload a JPEG, PNG, WebP, or GIF image.",
          ...snapshot,
        });
        return;
      }
      const imageData = normalizeBase64Media(body.image, MAX_IMAGE_BASE64_LENGTH);
      if (!imageData) {
        res.status(400).json({
          error: "Image is too large or invalid. Please choose a smaller picture.",
          ...snapshot,
        });
        return;
      }
      media.image = { data: imageData, mime_type: imageMime };
    }

    if (!rawQuestion && !media.audio && !media.image) {
      res.status(400).json({
        error: "Please type a question, record a voice note, or upload an image first.",
        ...snapshot,
      });
      return;
    }

    if (rawQuestion.length > MAX_QUESTION_LENGTH) {
      res.status(400).json({
        error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`,
        ...snapshot,
      });
      return;
    }

    try {
      const answer = await callGeminiTutor(rawQuestion, course, subject, history, media);
      const updatedQuota = incrementQuota(clientKey);
      res.json({
        answer,
        ...updatedQuota,
      });
    } catch (error) {
      const errObj = error as { name?: string; message?: string } | undefined;
      const isTimeout =
        errObj?.name === "AbortError" ||
        errObj?.name === "APIUserAbortError" ||
        (typeof errObj?.message === "string" &&
          errObj.message.toLowerCase().includes("abort"));
      console.error("Tutor generation failed:", error);
      res.status(isTimeout ? 504 : 502).json({
        error: isTimeout
          ? "The tutor took longer than 20 seconds to reply. Please try asking again — your question count was not used."
          : "The tutor could not answer right now. Please try again in a moment — your question count was not used.",
        ...getQuotaSnapshot(clientKey),
      });
    }
  };

  app.post("/api/chat", handleChatPost);
  app.post("/api/tutor", handleChatPost);

  const distDir = path.resolve(__dirname, "dist");
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res) => {
      if (req.path.startsWith("/api/")) {
        res.status(404).json({ error: "Not found" });
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MediStudy KE server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
