import { Router } from "express";
import { z } from "zod";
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
  validate({ params: movieIdParamsSchema }),
  async (req, res, next) => {
    try {
      const { tmdbId } = req.params as unknown as z.infer<
        typeof movieIdParamsSchema
      >;
      const data = await tmdbService.getMovieDetail(tmdbId);
      res.json(data);
    } catch (err) {
      next(err);
    }
  },
);
