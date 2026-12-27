import {
  ALLOWED_AUDIO_MIMES,
  ALLOWED_IMAGE_MIMES,
  corsHeaders,
  getClientKey,
  getQuotaSnapshot,
  incrementQuota,
  jsonResponse,
  MAX_AUDIO_BASE64_LENGTH,
  MAX_HISTORY_MESSAGES,
  MAX_IMAGE_BASE64_LENGTH,
  MAX_QUESTION_LENGTH,
  normalizeBase64Media,
  normalizeMimeType,
  sanitizeCourse,
  sanitizeSubject,
  SYSTEM_INSTRUCTION,
  TUTOR_TIMEOUT_MS,
  type Env,
} from "./_shared";

export interface EventContext {
  request: Request;
  env: Env;
}

interface IncomingHistoryItem {
  role: "user" | "assistant";
  content: string;
}

type InteractionContentBlock =
  | { type: "text"; text: string }
  | { type: "audio"; data: string; mime_type: string }
  | { type: "image"; data: string; mime_type: string };

function normalizeHistory(raw: unknown): IncomingHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is IncomingHistoryItem => {
      if (!item || typeof item !== "object") return false;
      const r = (item as Record<string, unknown>).role;
      const c = (item as Record<string, unknown>).content;
      return (r === "user" || r === "assistant") && typeof c === "string" && c.trim().length > 0;
    })
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) => ({
      role: item.role,
      content: item.content.trim().slice(0, 1200),
    }));
}

function extractInteractionText(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const obj = data as Record<string, unknown>;
  if (typeof obj.output_text === "string" && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  const steps = obj.steps;
  if (Array.isArray(steps)) {
    const chunks: string[] = [];
    for (const step of steps) {
      if (!step || typeof step !== "object") continue;
      const s = step as Record<string, unknown>;
      if (s.type === "model_output" && Array.isArray(s.content)) {
        for (const block of s.content) {
          if (block && typeof block === "object") {
            const b = block as Record<string, unknown>;
            if (b.type === "text" && typeof b.text === "string") {
              chunks.push(b.text);
            }
          }
        }
      }
    }
    return chunks.join("").trim();
  }
  return "";
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestPost(context: EventContext): Promise<Response> {
  const { request, env } = context;
  const clientKey = getClientKey(request);
  const snapshot = getQuotaSnapshot(clientKey);

  if (snapshot.remaining <= 0) {
    return jsonResponse(
      {
        error:
          "You have reached your 200 free questions for today. Your counter resets at midnight (EAT). Feel free to browse the Nursing and Clinical Medicine notes while you wait.",
        ...snapshot,
      },
      429
    );
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonResponse({ error: "Invalid request body.", ...snapshot }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid request body.", ...snapshot }, 400);
  }

  const rawQuestion = typeof body.question === "string" ? body.question.trim() : "";
  const course = sanitizeCourse(body.course);
  const subject = sanitizeSubject(body.subject);
  const history = normalizeHistory(body.history);

  const hasAudioInput = typeof body.audio === "string" && body.audio.trim().length > 0;
  const hasImageInput = typeof body.image === "string" && body.image.trim().length > 0;

  let audioData: string | null = null;
  let audioMime = "";
  if (hasAudioInput) {
    audioMime = normalizeMimeType(body.audioMime) || "audio/webm";
    if (!ALLOWED_AUDIO_MIMES.has(audioMime)) {
      return jsonResponse(
        { error: "Unsupported voice recording format. Please try recording again.", ...snapshot },
        400
      );
    }
    audioData = normalizeBase64Media(body.audio, MAX_AUDIO_BASE64_LENGTH);
    if (!audioData) {
      return jsonResponse(
        { error: "Voice note is too large or invalid. Please record a shorter clip.", ...snapshot },
        400
      );
    }
  }

  let imageData: string | null = null;
  let imageMime = "";
  if (hasImageInput) {
    imageMime = normalizeMimeType(body.imageMime) || "image/jpeg";
    if (!ALLOWED_IMAGE_MIMES.has(imageMime)) {
      return jsonResponse(
        { error: "Unsupported image format. Please upload a JPEG, PNG, WebP, or GIF image.", ...snapshot },
        400
      );
    }
    imageData = normalizeBase64Media(body.image, MAX_IMAGE_BASE64_LENGTH);
    if (!imageData) {
      return jsonResponse(
        { error: "Image is too large or invalid. Please choose a smaller picture.", ...snapshot },
        400
      );
    }
  }

  if (!rawQuestion && !audioData && !imageData) {
    return jsonResponse(
      { error: "Please type a question, record a voice note, or upload an image first.", ...snapshot },
      400
    );
  }

  if (rawQuestion.length > MAX_QUESTION_LENGTH) {
    return jsonResponse(
      { error: `Please keep your question under ${MAX_QUESTION_LENGTH} characters.`, ...snapshot },
      400
    );
  }

  const apiKey = env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return jsonResponse(
      {
        error:
          "The tutor is temporarily unavailable right now. Please try again shortly — your question count was not used.",
        ...snapshot,
      },
      503
    );
  }

  const contextPrefix = `[Course: ${course} | Subject: ${subject}]\n`;
  const userContent: InteractionContentBlock[] = [];

  if (audioData) {
    userContent.push({
      type: "audio",
      data: audioData,
      mime_type: audioMime,
    });
  }

  if (imageData) {
    userContent.push({
      type: "image",
      data: imageData,
      mime_type: imageMime,
    });
  }

  const fallbackPrompt =
    audioData && imageData
      ? "Listen carefully to my voice note and examine the attached image, then explain clearly like a teacher for a KMTC student."
      : audioData
        ? "Listen carefully to my voice note and answer my question clearly like a teacher for a KMTC student."
        : "Examine this image carefully and explain what it shows clearly like a teacher for a KMTC student.";

  userContent.push({
    type: "text",
    text: `${contextPrefix}${rawQuestion || fallbackPrompt}`,
  });

  const inputPayload =
    history.length === 0 && !audioData && !imageData
      ? `${contextPrefix}${rawQuestion}`
      : [
          ...history.map((m) => ({
            type: m.role === "user" ? "user_input" : "model_output",
            content: [{ type: "text" as const, text: m.content }],
          })),
          {
            type: "user_input",
            content: userContent,
          },
        ];

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TUTOR_TIMEOUT_MS);

  try {
    const geminiRes = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
          "User-Agent": "aistudio-build",
        },
        body: JSON.stringify({
          model: "gemini-3.5-flash-lite",
          input: inputPayload,
          system_instruction: SYSTEM_INSTRUCTION,
          generation_config: {
            thinking_level: "minimal",
          },
          store: false,
        }),
        signal: controller.signal,
      }
    );

    if (!geminiRes.ok) {
      console.error("Gemini API error status:", geminiRes.status);
      return jsonResponse(
        {
          error:
            "The tutor could not answer right now. Please try again in a moment — your question count was not used.",
          ...getQuotaSnapshot(clientKey),
        },
        502
      );
    }

    const data = await geminiRes.json();
    const answer = extractInteractionText(data);
    if (!answer) {
      return jsonResponse(
        {
          error:
            "The tutor returned an empty response. Please try asking again — your question count was not used.",
          ...getQuotaSnapshot(clientKey),
        },
        502
      );
    }

    const updatedQuota = incrementQuota(clientKey);
    return jsonResponse({ answer, ...updatedQuota }, 200);
  } catch (err) {
    const errObj = err as { name?: string } | undefined;
    const isTimeout = errObj?.name === "AbortError";
    return jsonResponse(
      {
        error: isTimeout
          ? "The tutor took longer than 20 seconds to reply. Please try asking again — your question count was not used."
          : "The tutor could not answer right now. Please try again in a moment — your question count was not used.",
        ...getQuotaSnapshot(clientKey),
      },
      isTimeout ? 504 : 502
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
