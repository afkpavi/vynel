import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res) => {
  let database: "ok" | "error" = "ok";

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "error";
  }

  const status = database === "ok" ? 200 : 503;

  res.status(status).json({
    status: database === "ok" ? "ok" : "degraded",
    service: "vynel-server",
    database,
    timestamp: new Date().toISOString(),
  });
});
