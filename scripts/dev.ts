export {};

const api = Bun.spawn(["bun", "--watch", "apps/api/src/index.ts"], {
  stdout: "inherit",
  stderr: "inherit",
});

const worker = Bun.spawn(["bun", "--watch", "apps/worker/src/index.ts"], {
  stdout: "inherit",
  stderr: "inherit",
});

const web = Bun.spawn(["bun", "--cwd", "apps/web", "dev"], {
  stdout: "inherit",
  stderr: "inherit",
});

function shutdown() {
  api.kill();
  worker.kill();
  web.kill();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await Promise.all([api.exited, worker.exited, web.exited]);
