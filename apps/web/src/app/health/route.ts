import { createApp } from "@education-os/api";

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
  return getApp().fetch(request);
}
