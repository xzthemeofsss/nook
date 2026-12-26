import { createApp, startServer } from "../../../../apps/api/src/index";

const rawPort = process.env.NOOK_API_PORT ?? "14337";
const port = Number.parseInt(rawPort, 10);

if (!Number.isInteger(port) || port < 1024 || port > 65535) {
  console.error(`Invalid NOOK_API_PORT: ${rawPort}`);
  process.exit(1);
}

const createdApp = createApp();
void startServer(createdApp, port);
