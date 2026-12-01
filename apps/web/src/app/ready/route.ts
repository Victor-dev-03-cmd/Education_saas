import { createApp } from "@education-os/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const app = createApp();

export async function GET(request: Request): Promise<Response> {
  return app.fetch(request);
}
