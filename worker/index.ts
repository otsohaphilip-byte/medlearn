import { jsonResponse, type Env } from "../functions/api/_shared";
import {
  onRequestOptions as onChatOptions,
  onRequestPost as onChatPost,
} from "../functions/api/chat";
import {
  onRequestGet as onDriveGet,
  onRequestOptions as onDriveOptions,
} from "../functions/api/drive";
import {
  onRequestGet as onQuotaGet,
  onRequestOptions as onQuotaOptions,
} from "../functions/api/tutor/quota";

interface AssetFetcher {
  fetch(input: Request | URL | string, init?: RequestInit): Promise<Response>;
}

interface WorkerEnv extends Env {
  ASSETS: AssetFetcher;
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    if (pathname === "/api/chat" || pathname === "/api/tutor") {
      if (method === "OPTIONS") return onChatOptions();
      if (method === "POST") return onChatPost({ request, env });
      return jsonResponse({ error: "Method not allowed. Use POST." }, 405, {
        Allow: "POST, OPTIONS",
      });
    }

    if (pathname === "/api/tutor/quota") {
      if (method === "OPTIONS") return onQuotaOptions();
      if (method === "GET") return onQuotaGet({ request });
      return jsonResponse({ error: "Method not allowed. Use GET." }, 405, {
        Allow: "GET, OPTIONS",
      });
    }

    if (pathname === "/api/drive") {
      if (method === "OPTIONS") return onDriveOptions();
      if (method === "GET") return onDriveGet({ request });
      return jsonResponse({ error: "Method not allowed. Use GET." }, 405, {
        Allow: "GET, OPTIONS",
      });
    }

    if (pathname.startsWith("/api/")) {
      return jsonResponse({ error: "API route not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  },
};
