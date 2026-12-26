import { PostType } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { postInclude, serializePosts } from "../services/post.service.js";

const feedQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const TIMELINE_TYPES: PostType[] = [
  PostType.POST,
  PostType.LOG,
  PostType.REPOST,
  PostType.QUOTE,
];

export const feedRouter = Router();

feedRouter.get(
  "/following",
  requireAuth,
  validate({ query: feedQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { cursor, limit } = req.query as unknown as z.infer<
        typeof feedQuerySchema
      >;
      const userId = auth!.user.id;

      const follows = await prisma.follow.findMany({
        where: { followerId: userId },
        select: { followingId: true },
      });

      const authorIds = [userId, ...follows.map((f) => f.followingId)];

      const raw = await prisma.post.findMany({
        where: {
          authorId: { in: authorIds },
          type: { in: TIMELINE_TYPES },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: postInclude,
      });

      const hasMore = raw.length > limit;
      const slice = hasMore ? raw.slice(0, limit) : raw;
      const items = await serializePosts(slice, userId);

      res.json({
        items,
        nextCursor: hasMore ? slice[slice.length - 1]?.id ?? null : null,
      });
    } catch (err) {
      next(err);
    }
  },
);

feedRouter.get(
  "/explore",
  optionalAuth,
  validate({ query: feedQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { cursor, limit } = req.query as unknown as z.infer<
        typeof feedQuerySchema
      >;
      const viewerId = auth?.user.id;

      const raw = await prisma.post.findMany({
        where: {
          type: { in: TIMELINE_TYPES },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: postInclude,
      });

      const hasMore = raw.length > limit;
      const slice = hasMore ? raw.slice(0, limit) : raw;
      const items = await serializePosts(slice, viewerId);

      res.json({
        items,
        nextCursor: hasMore ? slice[slice.length - 1]?.id ?? null : null,
      });
    } catch (err) {
      next(err);
    }
  },
);

feedRouter.get(
  "/bookmarks",
  requireAuth,
  validate({ query: feedQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { cursor, limit } = req.query as unknown as z.infer<
        typeof feedQuerySchema
      >;
      const userId = auth!.user.id;

      const bookmarks = await prisma.postBookmark.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: limit + 1,
        ...(cursor
          ? {
              cursor: { userId_postId: { userId, postId: cursor } },
              skip: 1,
            }
          : {}),
        include: {
          post: { include: postInclude },
        },
      });

      const hasMore = bookmarks.length > limit;
      const slice = hasMore ? bookmarks.slice(0, limit) : bookmarks;
      const items = await serializePosts(
        slice.map((b) => b.post),
        userId,
      );

      res.json({
        items,
        nextCursor: hasMore ? slice[slice.length - 1]?.postId ?? null : null,
      });
    } catch (err) {
      next(err);
    }
  },
);
