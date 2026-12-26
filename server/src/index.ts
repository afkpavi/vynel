import { env } from "./config/env.js";
import { createApp } from "./app.js";

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`Vynel server running on ${env.SERVER_URL} (${env.NODE_ENV})`);
});
