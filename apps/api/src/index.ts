import { getEnv } from "@education-os/config";
import { logStructured } from "@education-os/security";
import { createApp } from "./app";

const env = getEnv();
const app = createApp();

const server = Bun.serve({
  port: env.API_PORT,
  hostname: "127.0.0.1",
  fetch: app.fetch,
});

logStructured("info", "api_server_started", {
  url: `http://127.0.0.1:${server.port}`,
  nodeEnv: env.NODE_ENV,
  timezone: env.DEFAULT_TIMEZONE,
});
