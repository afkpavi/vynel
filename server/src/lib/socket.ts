import type { Server as HttpServer } from "node:http";
import { fromNodeHeaders } from "better-auth/node";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { auth } from "./auth.js";

let ioInstance: Server | null = null;

export function initSocketServer(httpServer: HttpServer): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const session = await auth.api.getSession({
        headers: fromNodeHeaders(socket.handshake.headers),
      });

      if (!session) {
        next(new Error("UNAUTHORIZED"));
        return;
      }

      socket.data.userId = session.user.id;
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (!userId) {
      socket.disconnect(true);
      return;
    }

    socket.join(`user:${userId}`);

    socket.on("conversation:join", (conversationId: unknown) => {
      if (typeof conversationId === "string" && conversationId.length > 0) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on("conversation:leave", (conversationId: unknown) => {
      if (typeof conversationId === "string" && conversationId.length > 0) {
        socket.leave(`conversation:${conversationId}`);
      }
    });
  });

  ioInstance = io;
  return io;
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  ioInstance?.to(`user:${userId}`).emit(event, payload);
}

export function emitToUsers(
  userIds: string[],
  event: string,
  payload: unknown,
) {
  if (!ioInstance) return;
  for (const userId of new Set(userIds)) {
    ioInstance.to(`user:${userId}`).emit(event, payload);
  }
}
