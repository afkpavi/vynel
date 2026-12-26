import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { healthRouter } from "./routes/health.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { moviesRouter } from "./routes/movies.routes.js";
import { uploadDirectory } from "./services/storage/index.js";

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  app.use(
    cors({
      origin: env.CLIENT_URL,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );

  // Better Auth must be mounted before express.json()
  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));

  if (env.STORAGE_DRIVER === "local") {
    app.use("/uploads", express.static(uploadDirectory));
  }

  app.use("/api/health", healthRouter);
  app.use("/api/me", meRouter);
  app.use("/api/movies", moviesRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
