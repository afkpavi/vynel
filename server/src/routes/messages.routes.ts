import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { emitToUsers } from "../lib/socket.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";

const userSelect = {
  id: true,
  name: true,
  handle: true,
  image: true,
} as const;

const searchUsersQuerySchema = z.object({
  q: z.string().trim().min(1).max(60),
});

const createConversationSchema = z.object({
  memberIds: z
    .array(z.string().min(1))
    .min(1, "Select at least one recipient")
    .max(20, "Group chats support up to 20 members"),
  name: z.string().trim().max(60).optional(),
  isGroup: z.boolean().optional(),
});

const conversationParamsSchema = z.object({
  conversationId: z.string().min(1),
});

const sendMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message must be 2,000 characters or fewer"),
});

export const messagesRouter = Router();

messagesRouter.get(
  "/users/search",
  requireAuth,
  validate({ query: searchUsersQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const q = String(req.query.q);

      const users = await prisma.user.findMany({
        where: {
          id: { not: auth!.user.id },
          handle: { not: null },
          OR: [
            { handle: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 10,
        select: userSelect,
      });

      res.json({ users });
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.get("/conversations", requireAuth, async (req, res, next) => {
  try {
    const { auth } = req as AuthenticatedRequest;
    const userId = auth!.user.id;

    const memberships = await prisma.conversationMember.findMany({
      where: { userId },
      include: {
        conversation: {
          include: {
            members: {
              include: { user: { select: userSelect } },
            },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { sender: { select: userSelect } },
            },
          },
        },
      },
      orderBy: { conversation: { updatedAt: "desc" } },
    });

    const conversations = await Promise.all(
      memberships.map(async (m) => {
        const conv = m.conversation;
        const unreadCount = await prisma.message.count({
          where: {
            conversationId: conv.id,
            senderId: { not: userId },
            createdAt: { gt: m.lastReadAt },
          },
        });
        const lastMsg = conv.messages[0] ?? null;

        return {
          id: conv.id,
          isGroup: conv.isGroup,
          name: conv.name,
          updatedAt: conv.updatedAt.toISOString(),
          unreadCount,
          members: conv.members.map((cm) => cm.user),
          lastMessage: lastMsg
            ? {
                id: lastMsg.id,
                content: lastMsg.content,
                createdAt: lastMsg.createdAt.toISOString(),
                sender: lastMsg.sender,
              }
            : null,
        };
      }),
    );

    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

messagesRouter.post(
  "/conversations",
  requireAuth,
  validate({ body: createConversationSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const body = req.body as z.infer<typeof createConversationSchema>;
      const userId = auth!.user.id;

      const otherIds = Array.from(
        new Set(body.memberIds.filter((id) => id !== userId)),
      );
      if (otherIds.length === 0) {
        throw new AppError(
          400,
          "INVALID_RECIPIENTS",
          "Select at least one other user",
        );
      }

      const validUsers = await prisma.user.findMany({
        where: { id: { in: otherIds } },
        select: { id: true },
      });
      if (validUsers.length !== otherIds.length) {
        throw new AppError(404, "USER_NOT_FOUND", "One or more users not found");
      }

      const isGroup = body.isGroup ?? otherIds.length > 1;

      // Reuse existing 1-on-1 conversation if one already exists
      if (!isGroup && otherIds.length === 1) {
        const targetId = otherIds[0];
        const existing = await prisma.conversation.findFirst({
          where: {
            isGroup: false,
            AND: [
              { members: { some: { userId } } },
              { members: { some: { userId: targetId } } },
            ],
          },
          include: {
            members: { include: { user: { select: userSelect } } },
            messages: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { sender: { select: userSelect } },
            },
          },
        });

        if (existing && existing.members.length === 2) {
          const lastMsg = existing.messages[0] ?? null;
          res.json({
            conversation: {
              id: existing.id,
              isGroup: existing.isGroup,
              name: existing.name,
              updatedAt: existing.updatedAt.toISOString(),
              unreadCount: 0,
              members: existing.members.map((m) => m.user),
              lastMessage: lastMsg
                ? {
                    id: lastMsg.id,
                    content: lastMsg.content,
                    createdAt: lastMsg.createdAt.toISOString(),
                    sender: lastMsg.sender,
                  }
                : null,
            },
          });
          return;
        }
      }

      const allMemberIds = [userId, ...otherIds];
      const created = await prisma.conversation.create({
        data: {
          isGroup,
          name: isGroup ? (body.name?.trim() || null) : null,
          members: {
            create: allMemberIds.map((id) => ({ userId: id })),
          },
        },
        include: {
          members: { include: { user: { select: userSelect } } },
        },
      });

      const payload = {
        id: created.id,
        isGroup: created.isGroup,
        name: created.name,
        updatedAt: created.updatedAt.toISOString(),
        unreadCount: 0,
        members: created.members.map((m) => m.user),
        lastMessage: null,
      };

      emitToUsers(otherIds, "dm:conversation", { conversation: payload });
      res.status(201).json({ conversation: payload });
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.get(
  "/conversations/:conversationId/messages",
  requireAuth,
  validate({ params: conversationParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { conversationId } = req.params as { conversationId: string };
      const userId = auth!.user.id;

      const member = await prisma.conversationMember.findUnique({
        where: { conversationId_userId: { conversationId, userId } },
      });
      if (!member) {
        throw new AppError(403, "FORBIDDEN", "You are not a member of this conversation");
      }

      const [messages] = await Promise.all([
        prisma.message.findMany({
          where: { conversationId },
          orderBy: { createdAt: "asc" },
          take: 100,
          include: { sender: { select: userSelect } },
        }),
        prisma.conversationMember.update({
          where: { conversationId_userId: { conversationId, userId } },
          data: { lastReadAt: new Date() },
        }),
      ]);

      res.json({
        messages: messages.map((m) => ({
          id: m.id,
          conversationId: m.conversationId,
          content: m.content,
          createdAt: m.createdAt.toISOString(),
          sender: m.sender,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.post(
  "/conversations/:conversationId/messages",
  requireAuth,
  validate({ params: conversationParamsSchema, body: sendMessageSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { conversationId } = req.params as { conversationId: string };
      const { content } = req.body as z.infer<typeof sendMessageSchema>;
      const userId = auth!.user.id;

      const members = await prisma.conversationMember.findMany({
        where: { conversationId },
        select: { userId: true },
      });

      if (!members.some((m) => m.userId === userId)) {
        throw new AppError(403, "FORBIDDEN", "You are not a member of this conversation");
      }

      const now = new Date();
      const message = await prisma.$transaction(async (tx) => {
        const created = await tx.message.create({
          data: {
            conversationId,
            senderId: userId,
            content,
          },
          include: { sender: { select: userSelect } },
        });

        await tx.conversation.update({
          where: { id: conversationId },
          data: { updatedAt: now },
        });

        await tx.conversationMember.update({
          where: { conversationId_userId: { conversationId, userId } },
          data: { lastReadAt: now },
        });

        return created;
      });

      const serialized = {
        id: message.id,
        conversationId: message.conversationId,
        content: message.content,
        createdAt: message.createdAt.toISOString(),
        sender: message.sender,
      };

      emitToUsers(
        members.map((m) => m.userId),
        "dm:message",
        { message: serialized },
      );

      res.status(201).json({ message: serialized });
    } catch (err) {
      next(err);
    }
  },
);

messagesRouter.post(
  "/conversations/:conversationId/read",
  requireAuth,
  validate({ params: conversationParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { conversationId } = req.params as { conversationId: string };
      const userId = auth!.user.id;

      await prisma.conversationMember.updateMany({
        where: { conversationId, userId },
        data: { lastReadAt: new Date() },
      });

      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
