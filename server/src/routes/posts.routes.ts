import { NotificationType, PostType } from "@prisma/client";
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { createNotification } from "../services/notification.service.js";
import { postInclude, serializePosts } from "../services/post.service.js";
import { storageService } from "../services/storage/index.js";
import { tmdbService } from "../services/tmdb.service.js";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 4,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(
        new AppError(
          400,
          "INVALID_FILE_TYPE",
          "Only JPEG, PNG, WebP, and GIF images are supported",
        ),
      );
      return;
    }
    cb(null, true);
  },
});

const createPostSchema = z
  .object({
    content: z
      .string()
      .trim()
      .max(500, "Posts must be 500 characters or fewer")
      .optional()
      .default(""),
    imageUrls: z.array(z.string().url()).max(4).optional().default([]),
    tmdbId: z.number().int().positive().nullable().optional(),
    quoteOfId: z.string().min(1).nullable().optional(),
    parentId: z.string().min(1).nullable().optional(),
  })
  .refine(
    (data) =>
      data.content.length > 0 ||
      data.imageUrls.length > 0 ||
      Boolean(data.quoteOfId),
    "Post must include text, an image, or a quoted post",
  );

const postIdParamsSchema = z.object({
  postId: z.string().min(1),
});

export const postsRouter = Router();

postsRouter.post(
  "/upload",
  requireAuth,
  upload.array("files", 4),
  async (req, res, next) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        throw new AppError(400, "FILE_REQUIRED", "At least one image is required");
      }

      const uploaded = await Promise.all(
        files.map((file) =>
          storageService.upload({
            buffer: file.buffer,
            originalName: file.originalname,
            mimeType: file.mimetype,
            folder: "posts",
          }),
        ),
      );

      res.status(201).json({ attachments: uploaded });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.post(
  "/",
  requireAuth,
  validate({ body: createPostSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const body = req.body as z.infer<typeof createPostSchema>;
      const userId = auth!.user.id;

      let type: PostType = PostType.POST;
      let parentId: string | null = null;
      let rootId: string | null = null;
      let repostOfId: string | null = null;
      let notifyRecipientId: string | null = null;

      if (body.parentId) {
        const parent = await prisma.post.findUnique({
          where: { id: body.parentId },
          select: { id: true, rootId: true, authorId: true },
        });
        if (!parent) {
          throw new AppError(404, "PARENT_NOT_FOUND", "Parent post not found");
        }
        type = PostType.REPLY;
        parentId = parent.id;
        rootId = parent.rootId ?? parent.id;
        notifyRecipientId = parent.authorId;
      } else if (body.quoteOfId) {
        const target = await prisma.post.findUnique({
          where: { id: body.quoteOfId },
          select: {
            id: true,
            type: true,
            repostOfId: true,
            authorId: true,
            repostOf: { select: { authorId: true } },
          },
        });
        if (!target) {
          throw new AppError(404, "POST_NOT_FOUND", "Quoted post not found");
        }
        type = PostType.QUOTE;
        repostOfId =
          target.type === PostType.REPOST && target.repostOfId
            ? target.repostOfId
            : target.id;
        notifyRecipientId =
          target.type === PostType.REPOST && target.repostOf
            ? target.repostOf.authorId
            : target.authorId;
      }

      let mediaId: string | null = null;
      if (body.tmdbId) {
        const media = await tmdbService.ensureMediaByTmdbId(body.tmdbId);
        mediaId = media.id;
      }

      const created = await prisma.post.create({
        data: {
          authorId: userId,
          type,
          content: body.content.length > 0 ? body.content : null,
          mediaId,
          parentId,
          rootId,
          repostOfId,
          ...(body.imageUrls.length > 0
            ? {
                attachments: {
                  create: body.imageUrls.map((url, idx) => ({
                    url,
                    order: idx,
                  })),
                },
              }
            : {}),
        },
        include: postInclude,
      });

      const [serialized] = await serializePosts([created], userId);

      if (notifyRecipientId && type === PostType.REPLY) {
        void createNotification({
          recipientId: notifyRecipientId,
          actorId: userId,
          type: NotificationType.REPLY,
          postId: created.id,
        });
      } else if (notifyRecipientId && type === PostType.QUOTE) {
        void createNotification({
          recipientId: notifyRecipientId,
          actorId: userId,
          type: NotificationType.QUOTE,
          postId: created.id,
        });
      }

      res.status(201).json({ post: serialized });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.get(
  "/:postId",
  optionalAuth,
  validate({ params: postIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { postId } = req.params as { postId: string };
      const viewerId = auth?.user.id;

      const post = await prisma.post.findUnique({
        where: { id: postId },
        include: postInclude,
      });

      if (!post) {
        throw new AppError(404, "POST_NOT_FOUND", "Post not found");
      }

      // Walk up parent chain (max 15 ancestors)
      const ancestorsRaw = [];
      let currentParentId = post.parentId;
      for (let depth = 0; depth < 15 && currentParentId; depth++) {
        const parent = await prisma.post.findUnique({
          where: { id: currentParentId },
          include: postInclude,
        });
        if (!parent) break;
        ancestorsRaw.unshift(parent);
        currentParentId = parent.parentId;
      }

      const repliesRaw = await prisma.post.findMany({
        where: { parentId: post.id },
        orderBy: { createdAt: "asc" },
        take: 100,
        include: postInclude,
      });

      const allSerialized = await serializePosts(
        [...ancestorsRaw, post, ...repliesRaw],
        viewerId,
      );

      const ancestors = allSerialized.slice(0, ancestorsRaw.length);
      const mainPost = allSerialized[ancestorsRaw.length];
      const replies = allSerialized.slice(ancestorsRaw.length + 1);

      res.json({
        post: mainPost,
        ancestors,
        replies,
      });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.post(
  "/:postId/like",
  requireAuth,
  validate({ params: postIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { postId } = req.params as { postId: string };
      const userId = auth!.user.id;

      const target = await prisma.post.findUnique({
        where: { id: postId },
        select: { id: true, authorId: true },
      });
      if (!target) {
        throw new AppError(404, "POST_NOT_FOUND", "Post not found");
      }

      const existing = await prisma.postLike.findUnique({
        where: { userId_postId: { userId, postId } },
      });

      let liked: boolean;
      if (existing) {
        await prisma.postLike.delete({
          where: { userId_postId: { userId, postId } },
        });
        liked = false;
      } else {
        await prisma.postLike.create({
          data: { userId, postId },
        });
        liked = true;
        void createNotification({
          recipientId: target.authorId,
          actorId: userId,
          type: NotificationType.LIKE,
          postId,
        });
      }

      const likeCount = await prisma.postLike.count({ where: { postId } });
      res.json({ liked, likeCount });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.post(
  "/:postId/bookmark",
  requireAuth,
  validate({ params: postIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { postId } = req.params as { postId: string };
      const userId = auth!.user.id;

      const target = await prisma.post.findUnique({
        where: { id: postId },
        select: { id: true },
      });
      if (!target) {
        throw new AppError(404, "POST_NOT_FOUND", "Post not found");
      }

      const existing = await prisma.postBookmark.findUnique({
        where: { userId_postId: { userId, postId } },
      });

      let bookmarked: boolean;
      if (existing) {
        await prisma.postBookmark.delete({
          where: { userId_postId: { userId, postId } },
        });
        bookmarked = false;
      } else {
        await prisma.postBookmark.create({
          data: { userId, postId },
        });
        bookmarked = true;
      }

      res.json({ bookmarked });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.post(
  "/:postId/repost",
  requireAuth,
  validate({ params: postIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { postId } = req.params as { postId: string };
      const userId = auth!.user.id;

      const target = await prisma.post.findUnique({
        where: { id: postId },
        select: {
          id: true,
          type: true,
          repostOfId: true,
          authorId: true,
          repostOf: { select: { authorId: true } },
        },
      });
      if (!target) {
        throw new AppError(404, "POST_NOT_FOUND", "Post not found");
      }

      const canonicalId =
        target.type === PostType.REPOST && target.repostOfId
          ? target.repostOfId
          : target.id;
      const canonicalAuthorId =
        target.type === PostType.REPOST && target.repostOf
          ? target.repostOf.authorId
          : target.authorId;

      const existing = await prisma.post.findFirst({
        where: {
          authorId: userId,
          type: PostType.REPOST,
          repostOfId: canonicalId,
        },
        select: { id: true },
      });

      let reposted: boolean;
      if (existing) {
        await prisma.post.delete({ where: { id: existing.id } });
        reposted = false;
      } else {
        await prisma.post.create({
          data: {
            authorId: userId,
            type: PostType.REPOST,
            repostOfId: canonicalId,
          },
        });
        reposted = true;
        void createNotification({
          recipientId: canonicalAuthorId,
          actorId: userId,
          type: NotificationType.REPOST,
          postId: canonicalId,
        });
      }

      const repostCount = await prisma.post.count({
        where: { repostOfId: canonicalId },
      });

      res.json({ reposted, repostCount });
    } catch (err) {
      next(err);
    }
  },
);

postsRouter.delete(
  "/:postId",
  requireAuth,
  validate({ params: postIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { postId } = req.params as { postId: string };

      const existing = await prisma.post.findUnique({
        where: { id: postId },
        select: { id: true, authorId: true },
      });

      if (!existing) {
        throw new AppError(404, "POST_NOT_FOUND", "Post not found");
      }

      if (existing.authorId !== auth!.user.id) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "You can only delete your own posts",
        );
      }

      await prisma.post.delete({ where: { id: postId } });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
