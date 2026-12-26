import { PostType } from "@prisma/client";
import { Router } from "express";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { tmdbService } from "../services/tmdb.service.js";

const halfStarRatingSchema = z
  .number()
  .min(0.5, "Rating must be at least 0.5")
  .max(5.0, "Rating must be at most 5.0")
  .refine(
    (val) => Math.round(val * 2) === val * 2,
    "Rating must be in 0.5 star increments",
  );

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "watchedDate must be YYYY-MM-DD");

const createLogSchema = z.object({
  tmdbId: z.number().int().positive(),
  watchedDate: dateStringSchema,
  isRewatch: z.boolean().default(false),
  rating: halfStarRatingSchema.nullable().optional(),
  review: z
    .string()
    .trim()
    .max(10000, "Review must be 10,000 characters or fewer")
    .nullable()
    .optional(),
  hasSpoilers: z.boolean().default(false),
});

const updateLogSchema = z.object({
  watchedDate: dateStringSchema.optional(),
  isRewatch: z.boolean().optional(),
  rating: halfStarRatingSchema.nullable().optional(),
  review: z
    .string()
    .trim()
    .max(10000, "Review must be 10,000 characters or fewer")
    .nullable()
    .optional(),
  hasSpoilers: z.boolean().optional(),
});

const logIdParamsSchema = z.object({
  logId: z.string().min(1),
});

export const logsRouter = Router();

logsRouter.post(
  "/",
  requireAuth,
  validate({ body: createLogSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const body = req.body as z.infer<typeof createLogSchema>;
      const userId = auth!.user.id;

      const media = await tmdbService.ensureMediaByTmdbId(body.tmdbId);
      const watchedDate = new Date(`${body.watchedDate}T00:00:00.000Z`);
      const normalizedReview =
        body.review && body.review.length > 0 ? body.review : null;

      const result = await prisma.$transaction(async (tx) => {
        const log = await tx.diaryLog.create({
          data: {
            userId,
            mediaId: media.id,
            watchedDate,
            isRewatch: body.isRewatch,
            rating: body.rating ?? null,
            review: normalizedReview,
            hasSpoilers: normalizedReview ? body.hasSpoilers : false,
          },
          include: {
            media: true,
            user: {
              select: { id: true, name: true, handle: true, image: true },
            },
          },
        });

        await tx.userMediaState.upsert({
          where: {
            userId_mediaId: { userId, mediaId: media.id },
          },
          create: {
            userId,
            mediaId: media.id,
            watched: true,
            watchlisted: false,
            rating: body.rating ?? null,
            watchedAt: watchedDate,
          },
          update: {
            watched: true,
            watchlisted: false,
            watchedAt: watchedDate,
            ...(body.rating !== undefined && body.rating !== null
              ? { rating: body.rating }
              : {}),
          },
        });

        await tx.post.create({
          data: {
            authorId: userId,
            type: PostType.LOG,
            content: normalizedReview,
            mediaId: media.id,
            diaryLogId: log.id,
          },
        });

        return log;
      });

      res.status(201).json({
        log: {
          id: result.id,
          watchedDate: result.watchedDate.toISOString().slice(0, 10),
          isRewatch: result.isRewatch,
          rating: result.rating,
          review: result.review,
          hasSpoilers: result.hasSpoilers,
          createdAt: result.createdAt.toISOString(),
          user: result.user,
          movie: {
            id: result.media.id,
            tmdbId: result.media.tmdbId,
            title: result.media.title,
            posterPath: result.media.posterPath,
            releaseYear: result.media.releaseDate
              ? result.media.releaseDate.getUTCFullYear()
              : null,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

logsRouter.patch(
  "/:logId",
  requireAuth,
  validate({ params: logIdParamsSchema, body: updateLogSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { logId } = req.params as { logId: string };
      const body = req.body as z.infer<typeof updateLogSchema>;

      const existing = await prisma.diaryLog.findUnique({
        where: { id: logId },
      });

      if (!existing) {
        throw new AppError(404, "LOG_NOT_FOUND", "Diary log not found");
      }

      if (existing.userId !== auth!.user.id) {
        throw new AppError(403, "FORBIDDEN", "You can only edit your own logs");
      }

      const normalizedReview =
        body.review !== undefined
          ? body.review && body.review.length > 0
            ? body.review
            : null
          : existing.review;

      const updated = await prisma.$transaction(async (tx) => {
        const log = await tx.diaryLog.update({
          where: { id: logId },
          data: {
            ...(body.watchedDate !== undefined
              ? { watchedDate: new Date(`${body.watchedDate}T00:00:00.000Z`) }
              : {}),
            ...(body.isRewatch !== undefined ? { isRewatch: body.isRewatch } : {}),
            ...(body.rating !== undefined ? { rating: body.rating } : {}),
            ...(body.review !== undefined ? { review: normalizedReview } : {}),
            ...(body.hasSpoilers !== undefined
              ? { hasSpoilers: normalizedReview ? body.hasSpoilers : false }
              : {}),
          },
        });

        await tx.post.updateMany({
          where: { diaryLogId: logId },
          data: { content: normalizedReview },
        });

        return log;
      });

      res.json({
        log: {
          id: updated.id,
          watchedDate: updated.watchedDate.toISOString().slice(0, 10),
          isRewatch: updated.isRewatch,
          rating: updated.rating,
          review: updated.review,
          hasSpoilers: updated.hasSpoilers,
          createdAt: updated.createdAt.toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

logsRouter.delete(
  "/:logId",
  requireAuth,
  validate({ params: logIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { logId } = req.params as { logId: string };

      const existing = await prisma.diaryLog.findUnique({
        where: { id: logId },
      });

      if (!existing) {
        throw new AppError(404, "LOG_NOT_FOUND", "Diary log not found");
      }

      if (existing.userId !== auth!.user.id) {
        throw new AppError(403, "FORBIDDEN", "You can only delete your own logs");
      }

      await prisma.diaryLog.delete({ where: { id: logId } });
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  },
);
