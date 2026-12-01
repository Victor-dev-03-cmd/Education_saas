import { classifyDatabaseError, createApp } from "@education-os/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let cachedApp: ReturnType<typeof createApp> | null = null;
function getApp() {
  if (!cachedApp) {
    cachedApp = createApp();
  }
  return cachedApp;
}

export async function GET(request: Request): Promise<Response> {
  try {
    return await getApp().fetch(request);
  } catch (err) {
    const classified = classifyDatabaseError(err);
    return Response.json(
      {
        status: "degraded",
        error: classified,
      },
      { status: 503, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}
