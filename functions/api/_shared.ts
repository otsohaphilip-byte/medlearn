export const DAILY_LIMIT = 200;
export const MAX_QUESTION_LENGTH = 1000;
export const MAX_HISTORY_MESSAGES = 6;
export const TUTOR_TIMEOUT_MS = 20_000;
export const MAX_AUDIO_BASE64_LENGTH = 8_000_000;
export const MAX_IMAGE_BASE64_LENGTH = 6_000_000;

export const ALLOWED_AUDIO_MIMES = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/aac",
  "audio/flac",
  "audio/m4a",
  "audio/x-m4a",
]);

export const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export function normalizeMimeType(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const base = raw.split(";")[0]?.trim().toLowerCase() ?? "";
  if (base === "image/jpg") return "image/jpeg";
  if (base === "audio/x-m4a") return "audio/mp4";
  if (base === "audio/x-wav") return "audio/wav";
  return base;
}

export function normalizeBase64Media(raw: unknown, maxLength: number): string | null {
  if (typeof raw !== "string") return null;
  let cleaned = raw.trim();
  if (!cleaned) return null;
  const commaIdx = cleaned.indexOf(",");
  if (cleaned.startsWith("data:") && commaIdx !== -1) {
    cleaned = cleaned.slice(commaIdx + 1).trim();
  }
  cleaned = cleaned.replace(/\s+/g, "");
  if (!cleaned || cleaned.length > maxLength) return null;
  if (!/^[A-Za-z0-9+/=_-]+$/.test(cleaned)) return null;
  return cleaned;
}

export const ALLOWED_COURSES = new Set([
  "Nursing",
  "Clinical Medicine",
]);

export const SYSTEM_INSTRUCTION = `You are MediStudy KE Tutor, a warm, clear Kenyan medical educator helping KMTC Nursing and Clinical Medicine students revise quickly.

Rules for every answer:
1. Keep the text explanation short: aim for 110 to 180 words (STRICT MAXIMUM 200 words of prose outside any SVG code block).
2. Explain simply like a classroom teacher in plain English. Define medical terms briefly.
3. Always include one short, relatable Kenyan ward or clinic example.
4. Format cleanly with short paragraphs, **bold** mini-headings, and brief bullet points. Never use LaTeX delimiters like $...$; write values plainly (e.g., 140/90 mmHg).
5. When the topic involves anatomy, physiology, pathophysiology, or a clinical process (e.g. heart, lungs, nephron, hypertension, labor stages, blood flow, neuron, GIT, shock, endocrine, bone, pharmacology action, immunization), ALWAYS include exactly ONE simple, clean, clearly labelled SVG diagram inside a \`\`\`svg ... \`\`\` fenced code block:
   - Use viewBox="0 0 420 220" (no external links, no scripts, no animations, no foreignObject).
   - Use clean white background (#FFFFFF) with rounded subtle border, emerald green (#0E7A53), mint (#EDF8F2), sky blue (#0284C7), coral red (#DC2626), amber (#D97706), and dark slate (#152A21).
   - Use simple basic shapes only (rect, circle, ellipse, line, polyline, polygon, path, text) with clear readable font-size="11" or "12" labels that do NOT overlap.
   - Add a clear short title inside the SVG at the top.
6. For dosage math, show concise step-by-step calculation with units.
7. Keep guidance educational only — do not diagnose or prescribe for real patients.`;

export interface Env {
  GEMINI_API_KEY?: string;
}

export interface QuotaSnapshot {
  limit: number;
  used: number;
  remaining: number;
  dateKey: string;
  resetsAt: string;
}

// Per-isolate in-memory store (mirrors Node server behavior with zero extra setup)
const quotaStore = new Map<string, number>();

export function getNairobiDateKey(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function getNextNairobiMidnightIso(): string {
  const dateKey = getNairobiDateKey();
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcMs = Date.UTC(y, m - 1, d + 1, -3, 0, 0);
  return new Date(utcMs).toISOString();
}

export function getClientKey(request: Request): string {
  const headerToken = request.headers.get("x-student-session")?.trim() ?? "";
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(headerToken)) {
    return `sess:${headerToken}`;
  }
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return `ip:${ip}`;
}

function pruneOldRecords(todayKey: string): void {
  const prefix = `${todayKey}|`;
  for (const key of quotaStore.keys()) {
    if (!key.startsWith(prefix)) {
      quotaStore.delete(key);
    }
  }
}

export function getQuotaSnapshot(clientKey: string): QuotaSnapshot {
  const dateKey = getNairobiDateKey();
  pruneOldRecords(dateKey);
  const used = quotaStore.get(`${dateKey}|${clientKey}`) ?? 0;
  return {
    limit: DAILY_LIMIT,
    used,
    remaining: Math.max(0, DAILY_LIMIT - used),
    dateKey,
    resetsAt: getNextNairobiMidnightIso(),
  };
}

export function incrementQuota(clientKey: string): QuotaSnapshot {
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

export function sanitizeCourse(raw: unknown): string {
  const value = typeof raw === "string" ? raw.trim() : "";
  return ALLOWED_COURSES.has(value) ? value : "Nursing";
}

export function sanitizeSubject(raw: unknown): string {
  const value = typeof raw === "string" ? raw : "";
  const cleaned = value.replace(/[\r\n[\]]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || "All Subjects";
}

export function corsHeaders(): HeadersInit {
  return {
    "X-Content-Type-Options": "nosniff",
  };
}

export function jsonResponse(body: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

export interface DriveItem {
  id: string;
  title: string;
  isFolder: boolean;
  url: string;
  ext: string;
  system: string;
  sourceFolderId: string;
}

const SYSTEM_RULES: Array<{ name: string; pattern: RegExp }> = [
  {
    name: "Cardiovascular",
    pattern: /\b(cardio|heart|cvd|hypertens|ecg|circulat|arter|vein|vascular|stroke|shock|angina|arrhythm|blood pressure|aorta|coronary)/i,
  },
  {
    name: "Respiratory",
    pattern: /\b(respirat|lung|pulmon|breath|airway|asthma|copd|pneumon|tb\b|tubercul|pleur|thorax|trachea|bronch|oxygen|abg\b|ent\b|ear|nose|throat|laryn|pharyn|alveol)/i,
  },
  {
    name: "Nervous System",
    pattern: /\b(neuro|nervous|nerve|brain|spinal|cranial|mening|seizure|epilep|cns\b|pns\b|autonomic|ophthalm|optic|special sense|vision|reflex|eye)/i,
  },
  {
    name: "GIT & Digestive",
    pattern: /\b(git\b|gastro|digest|abdom|stomach|liver|hepat|gall|pancrea|bowel|intestin|peptic|ulcer|diarrh|typhoid|colon|rectal|esophag|oesophag|oral|aliment|hernia|appendic)/i,
  },
  {
    name: "Musculoskeletal",
    pattern: /\b(musc|bone|skelet|orthop|fractur|joint|deltoid|shoulder|thigh|leg\b|foot|arm\b|neck|pelvi|back|scapula|face|head|wrist|hand|spine|arthrit|trauma|dislocat|amputat|orthopaed)/i,
  },
  {
    name: "Renal & Urinary",
    pattern: /\b(renal|kidney|urinar|nephro|urolog|bladder|uti\b|dialys|electrolyt|fluid|acid base|gud\b|genitourinar|prostat|catheter)/i,
  },
  {
    name: "Endocrine & Metabolic",
    pattern: /\b(endocrin|diabet|thyroid|insulin|hormon|adrenal|pituitar|metabol|dka\b|goiter|goitre|cushing|addison|pancreatic)/i,
  },
  {
    name: "Blood & Lymphatic",
    pattern: /\b(hematol|haematol|blood|anemi|anaemi|lymph|spleen|coagul|leukem|leukaem|sickle|transfus|allergy|hemophil|haemophil)/i,
  },
  {
    name: "Reproductive & MNH",
    pattern: /\b(reproduct|obstet|gynec|gynaec|midwif|mnh\b|labor|labour|pregnan|anc\b|pnc\b|partograph|family plan|contracept|preeclamps|eclamp|postpartum|antenat|matern|newborn|gender|sexual|uter|ovar|breast)/i,
  },
  {
    name: "Infectious & HIV",
    pattern: /\b(hiv|sti\b|std\b|malaria|microbiolog|bacter|virus|viral|fungal|parasit|infect|sepsis|cholera|immuniz|vaccin|kepi|cold chain|covid|hepatitis|immunolog)/i,
  },
  {
    name: "Skin & Dermatology",
    pattern: /\b(dermat|skin|burn|wound|integument|rash|eczema|psoriasis|scabies|cellulit)/i,
  },
  {
    name: "Pharmacology & Drugs",
    pattern: /\b(pharmacol|drug|antibiot|analges|dosag|drip|medicat|prescri|opioid|nsaid|antihypertens|beta block|diuretic|chemoth)/i,
  },
  {
    name: "Mental Health",
    pattern: /\b(mental|psych|depress|anxiet|schizo|bipolar|substanc|counsel|mse\b|suicid|therap)/i,
  },
  {
    name: "Paediatrics",
    pattern: /\b(paed|pediat|child|neonat|infant|growth|kwashiorkor|marasmus|malnutrit|imci|apgar)/i,
  },
  {
    name: "Community & Public Health",
    pattern: /\b(communit|demograph|epidemiolog|nutrit|sanit|phc\b|primary health|hsm\b|manag|research|anthropolog|communicat|computer|health educ)/i,
  },
  {
    name: "Fundamentals & Procedures",
    pattern: /\b(fundamental|procedur|nursing process|bls\b|first aid|vital|history tak|protocol|case stud|exam|revision|paper|osce|kern|skill|surgery|surgical|preop|postop)/i,
  },
];

export function classifySystem(title: string, fallback = "General & Full Notes"): string {
  const normalized = title
    .replace(/\.(pdf|pptx?|docx?)$/i, "")
    .replace(/[_./-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  for (const rule of SYSTEM_RULES) {
    if (rule.pattern.test(normalized)) {
      return rule.name;
    }
  }
  return fallback;
}

export function cleanNoteTitle(raw: string): string {
  return raw
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export function getFileExtension(title: string, isFolder: boolean): string {
  if (isFolder) return "FOLDER";
  const match = title.match(/\.([a-zA-Z0-9]{2,5})$/);
  if (!match) return "FILE";
  return match[1].toUpperCase();
}

export function parseDriveFolderHtml(html: string, sourceFolderId: string): DriveItem[] {
  const regex =
    /<div class="flip-entry" id="entry-([^"]+)"[\s\S]*?<a href="([^"]+)"[\s\S]*?<div class="flip-entry-title">([^<]+)<\/div>/g;
  const items: DriveItem[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null = null;

  while ((match = regex.exec(html)) !== null) {
    const id = match[1].trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const url = match[2].replace(/&amp;/g, "&").trim();
    const title = cleanNoteTitle(match[3]);
    const isFolder = url.includes("/folders/");
    const ext = getFileExtension(title, isFolder);

    items.push({
      id,
      title,
      isFolder,
      url,
      ext,
      system: classifySystem(title),
      sourceFolderId,
    });
  }

  return items;
}
