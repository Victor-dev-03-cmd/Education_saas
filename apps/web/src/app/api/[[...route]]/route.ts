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

async function handleRequest(request: Request): Promise<Response> {
  try {
    return await getApp().fetch(request);
  } catch (err) {
    const classified = classifyDatabaseError(err);
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        level: "error",
        service: "education-os-web-api",
        code: classified.code,
        message: err instanceof Error ? err.message : String(err),
      }),
    );
    return Response.json(
      {
        error: {
          code: classified.code,
          message: classified.message,
        },
      },
      { status: 500, headers: { "Cache-Control": "no-store, private" } },
    );
  }
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
export const OPTIONS = handleRequest;
