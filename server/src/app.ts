import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { feedRouter } from "./routes/feed.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { logsRouter } from "./routes/logs.routes.js";
import { meRouter } from "./routes/me.routes.js";
import { messagesRouter } from "./routes/messages.routes.js";
import { moviesRouter } from "./routes/movies.routes.js";
import { notificationsRouter } from "./routes/notifications.routes.js";
import { postsRouter } from "./routes/posts.routes.js";
import { usersRouter } from "./routes/users.routes.js";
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
  app.use("/api/logs", logsRouter);
  app.use("/api/posts", postsRouter);
  app.use("/api/feed", feedRouter);
  app.use("/api/notifications", notificationsRouter);
  app.use("/api/messages", messagesRouter);
  app.use("/api/users", usersRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
