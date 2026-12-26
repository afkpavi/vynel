import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import {
  optionalAuth,
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { tmdbService } from "../services/tmdb.service.js";

const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
});

const trendingQuerySchema = z.object({
  window: z.enum(["day", "week"]).default("week"),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

const searchQuerySchema = z.object({
  q: z.string().trim().min(1, "Search query is required").max(120),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

const movieIdParamsSchema = z.object({
  tmdbId: z.coerce.number().int().positive("Invalid TMDB movie ID"),
});

const halfStarRatingSchema = z
  .number()
  .min(0.5, "Rating must be at least 0.5")
  .max(5.0, "Rating must be at most 5.0")
  .refine(
    (val) => Math.round(val * 2) === val * 2,
    "Rating must be in 0.5 star increments",
  );

const updateMediaStateSchema = z.object({
  watched: z.boolean().optional(),
  liked: z.boolean().optional(),
  watchlisted: z.boolean().optional(),
  rating: halfStarRatingSchema.nullable().optional(),
});

export const moviesRouter = Router();

moviesRouter.get(
  "/trending",
  validate({ query: trendingQuerySchema }),
  async (req, res, next) => {
    try {
      const { window, page } = req.query as unknown as z.infer<
        typeof trendingQuerySchema
      >;
      const data = await tmdbService.getTrendingMovies(window, page);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

moviesRouter.get(
  "/popular",
  validate({ query: pageQuerySchema }),
  async (req, res, next) => {
    try {
      const { page } = req.query as unknown as z.infer<typeof pageQuerySchema>;
      const data = await tmdbService.getPopularMovies(page);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

moviesRouter.get(
  "/top-rated",
  validate({ query: pageQuerySchema }),
  async (req, res, next) => {
    try {
      const { page } = req.query as unknown as z.infer<typeof pageQuerySchema>;
      const data = await tmdbService.getTopRatedMovies(page);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

moviesRouter.get(
  "/search",
  validate({ query: searchQuerySchema }),
  async (req, res, next) => {
    try {
      const { q, page } = req.query as unknown as z.infer<
        typeof searchQuerySchema
      >;
      const data = await tmdbService.searchMovies(q, page);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

moviesRouter.get(
  "/:tmdbId",
  optionalAuth,
  validate({ params: movieIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { tmdbId } = req.params as unknown as z.infer<
        typeof movieIdParamsSchema
      >;
      const data = await tmdbService.getMovieDetail(tmdbId, auth?.user.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);

moviesRouter.put(
  "/:tmdbId/state",
  requireAuth,
  validate({ params: movieIdParamsSchema, body: updateMediaStateSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { tmdbId } = req.params as unknown as z.infer<
        typeof movieIdParamsSchema
      >;
      const body = req.body as z.infer<typeof updateMediaStateSchema>;

      const media = await tmdbService.ensureMediaByTmdbId(tmdbId);

      const existing = await prisma.userMediaState.findUnique({
        where: {
          userId_mediaId: { userId: auth!.user.id, mediaId: media.id },
        },
      });

      const nextRating =
        body.rating !== undefined ? body.rating : (existing?.rating ?? null);

      // Rating a movie automatically marks it watched
      let nextWatched =
        body.watched !== undefined ? body.watched : (existing?.watched ?? false);
      if (body.rating !== undefined && body.rating !== null) {
        nextWatched = true;
      }

      const nextLiked =
        body.liked !== undefined ? body.liked : (existing?.liked ?? false);

      let nextWatchlisted =
        body.watchlisted !== undefined
          ? body.watchlisted
          : (existing?.watchlisted ?? false);
      if (body.watched === true && body.watchlisted === undefined) {
        nextWatchlisted = false;
      }

      const state = await prisma.userMediaState.upsert({
        where: {
          userId_mediaId: { userId: auth!.user.id, mediaId: media.id },
        },
        create: {
          userId: auth!.user.id,
          mediaId: media.id,
          watched: nextWatched,
          liked: nextLiked,
          watchlisted: nextWatchlisted,
          rating: nextRating,
          watchedAt: nextWatched ? new Date() : null,
        },
        update: {
          watched: nextWatched,
          liked: nextLiked,
          watchlisted: nextWatchlisted,
          rating: nextRating,
          ...(nextWatched && !existing?.watched ? { watchedAt: new Date() } : {}),
        },
      });

      const [ratingAgg, logCount, viewerLogCount] = await Promise.all([
        prisma.userMediaState.aggregate({
          where: { mediaId: media.id, rating: { not: null } },
          _avg: { rating: true },
          _count: { rating: true },
        }),
        prisma.diaryLog.count({ where: { mediaId: media.id } }),
        prisma.diaryLog.count({
          where: { userId: auth!.user.id, mediaId: media.id },
        }),
      ]);

      res.json({
        state: {
          watched: state.watched,
          liked: state.liked,
          watchlisted: state.watchlisted,
          rating: state.rating,
          logCount: viewerLogCount,
        },
        vynelStats: {
          averageRating:
            ratingAgg._avg.rating !== null
              ? Math.round(ratingAgg._avg.rating * 10) / 10
              : null,
          ratingCount: ratingAgg._count.rating,
          logCount,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);
