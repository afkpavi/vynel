import { NotificationType } from "@prisma/client";
import { prisma } from "../lib/prisma.js";
import { emitToUser } from "../lib/socket.js";

const notificationInclude = {
  actor: {
    select: {
      id: true,
      name: true,
      handle: true,
      image: true,
    },
  },
  post: {
    select: {
      id: true,
      type: true,
      content: true,
      media: {
        select: { title: true },
      },
    },
  },
} as const;

export interface SerializedNotification {
  id: string;
  type: NotificationType;
  readAt: string | null;
  createdAt: string;
  actor: {
    id: string;
    name: string;
    handle: string | null;
    image: string | null;
  };
  post: {
    id: string;
    type: string;
    content: string | null;
    movieTitle: string | null;
  } | null;
}

export function serializeNotification(
  n: {
    id: string;
    type: NotificationType;
    readAt: Date | null;
    createdAt: Date;
    actor: {
      id: string;
      name: string;
      handle: string | null;
      image: string | null;
    };
    post: {
      id: string;
      type: string;
      content: string | null;
      media: { title: string } | null;
    } | null;
  },
): SerializedNotification {
  return {
    id: n.id,
    type: n.type,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
    actor: n.actor,
    post: n.post
      ? {
          id: n.post.id,
          type: n.post.type,
          content: n.post.content,
          movieTitle: n.post.media?.title ?? null,
        }
      : null,
  };
}

export async function createNotification(input: {
  recipientId: string;
  actorId: string;
  type: NotificationType;
  postId?: string | null;
}) {
  if (input.recipientId === input.actorId) return null;

  try {
    const created = await prisma.notification.create({
      data: {
        recipientId: input.recipientId,
        actorId: input.actorId,
        type: input.type,
        postId: input.postId ?? null,
      },
      include: notificationInclude,
    });

    const unreadCount = await prisma.notification.count({
      where: { recipientId: input.recipientId, readAt: null },
    });

    const serialized = serializeNotification(created);
    emitToUser(input.recipientId, "notification:new", {
      notification: serialized,
      unreadCount,
    });

    return serialized;
  } catch (err) {
    console.error("[Notification Error]", err);
    return null;
  }
}

export { notificationInclude };
