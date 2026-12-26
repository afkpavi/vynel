import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import {
  notificationInclude,
  serializeNotification,
} from "../services/notification.service.js";

const idParamsSchema = z.object({
  id: z.string().min(1),
});

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { auth } = req as AuthenticatedRequest;
    const userId = auth!.user.id;

    const [items, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: { recipientId: userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: notificationInclude,
      }),
      prisma.notification.count({
        where: { recipientId: userId, readAt: null },
      }),
    ]);

    res.json({
      notifications: items.map(serializeNotification),
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get(
  "/unread-count",
  requireAuth,
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const unreadCount = await prisma.notification.count({
        where: { recipientId: auth!.user.id, readAt: null },
      });
      res.json({ unreadCount });
    } catch (err) {
      next(err);
    }
  },
);

notificationsRouter.post("/read-all", requireAuth, async (req, res, next) => {
  try {
    const { auth } = req as AuthenticatedRequest;
    await prisma.notification.updateMany({
      where: { recipientId: auth!.user.id, readAt: null },
      data: { readAt: new Date() },
    });
    res.json({ unreadCount: 0 });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post(
  "/:id/read",
  requireAuth,
  validate({ params: idParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { id } = req.params as { id: string };

      await prisma.notification.updateMany({
        where: { id, recipientId: auth!.user.id, readAt: null },
        data: { readAt: new Date() },
      });

      const unreadCount = await prisma.notification.count({
        where: { recipientId: auth!.user.id, readAt: null },
      });
      res.json({ unreadCount });
    } catch (err) {
      next(err);
    }
  },
);
