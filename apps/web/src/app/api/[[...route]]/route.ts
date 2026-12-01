import { createApp } from "@education-os/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const app = createApp();

async function handleRequest(request: Request): Promise<Response> {
  return app.fetch(request);
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
export const OPTIONS = handleRequest;
