import {
  corsHeaders,
  jsonResponse,
  parseDriveFolderHtml,
  type DriveItem,
} from "./_shared";

interface EventContext {
  request: Request;
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

const VALID_DRIVE_ID = /^[a-zA-Z0-9_-]{10,64}$/;

export async function onRequestGet(context: EventContext): Promise<Response> {
  const url = new URL(context.request.url);
  const rawIds = url.searchParams.get("folderIds") || url.searchParams.get("folderId") || "";
  const folderIds = Array.from(
    new Set(
      rawIds
        .split(",")
        .map((s) => s.trim())
        .filter((s) => VALID_DRIVE_ID.test(s))
    )
  ).slice(0, 8);

  if (folderIds.length === 0) {
    return jsonResponse({ error: "Missing valid folderId parameter." }, 400);
  }

  try {
    const results = await Promise.all(
      folderIds.map(async (id) => {
        const res = await fetch(
          `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#list`,
          {
            headers: {
              "User-Agent": "Mozilla/5.0 MediStudyKE/2.0",
            },
          }
        );
        if (!res.ok) return [] as DriveItem[];
        const html = await res.text();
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

    return jsonResponse(
      { items, systems, total: items.length },
      200,
      { "Cache-Control": "public, max-age=300, s-maxage=600" }
    );
  } catch (err) {
    console.error("Drive listing error:", err);
    return jsonResponse(
      { error: "Unable to load notes list right now. You can still open the Drive folder directly." },
      502
    );
  }
}
