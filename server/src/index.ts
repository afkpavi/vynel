import http from "node:http";
import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { initSocketServer } from "./lib/socket.js";

const app = createApp();
const httpServer = http.createServer(app);

initSocketServer(httpServer);

httpServer.listen(env.PORT, () => {
  console.log(`Vynel server running on ${env.SERVER_URL} (${env.NODE_ENV})`);
});
