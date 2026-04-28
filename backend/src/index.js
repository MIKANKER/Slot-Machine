import http from "http";
import { config } from "./config.js";
import { connectDb } from "./db.js";
import { createIo } from "./socket/index.js";
import { createApp } from "./app.js";
import { startDueSoonJob } from "./jobs/dueSoon.js";

async function main() {
  await connectDb();

  const server = http.createServer();
  const io = createIo(server, { clientOrigin: config.clientOrigin });
  const app = createApp({ io });

  server.on("request", app);

  startDueSoonJob({ io });

  server.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`Backend listening on http://localhost:${config.port}`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

