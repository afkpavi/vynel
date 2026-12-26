import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import {
  requireAuth,
  type AuthenticatedRequest,
} from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.js";
import { storageService } from "../services/storage/index.js";
import { tmdbService } from "../services/tmdb.service.js";

const RESERVED_HANDLES = new Set([
  "admin",
  "api",
  "auth",
  "bookmarks",
  "discover",
  "explore",
  "films",
  "home",
  "login",
  "messages",
  "movies",
  "notifications",
  "onboarding",
  "profile",
  "search",
  "settings",
  "signup",
  "vynel",
]);

const handleSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Handle must be at least 3 characters")
  .max(24, "Handle must be at most 24 characters")
  .regex(
    /^[a-z0-9_]+$/,
    "Handle can only contain lowercase letters, numbers, and underscores",
  )
  .refine((value) => !RESERVED_HANDLES.has(value), "That handle is reserved");

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, "Display name is required").max(50).optional(),
  handle: handleSchema.optional(),
  bio: z.string().trim().max(240, "Bio must be 240 characters or fewer").optional(),
});

const handleQuerySchema = z.object({
  handle: z.string().trim().toLowerCase().min(1),
});

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB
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

const userSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  handle: true,
  bio: true,
  bannerUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const meRouter = Router();

meRouter.get("/", requireAuth, async (req, res, next) => {
  try {
    const { auth } = req as AuthenticatedRequest;
    const user = await prisma.user.findUnique({
      where: { id: auth!.user.id },
      select: userSelect,
    });

    if (!user) {
      throw new AppError(404, "USER_NOT_FOUND", "User not found");
    }

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

meRouter.get(
  "/handle-available",
  requireAuth,
  validate({ query: handleQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const rawHandle = String(req.query.handle);
      const parsed = handleSchema.safeParse(rawHandle);

      if (!parsed.success) {
        res.json({
          available: false,
          reason: parsed.error.issues[0]?.message ?? "Invalid handle",
        });
        return;
      }

      const existing = await prisma.user.findUnique({
        where: { handle: parsed.data },
        select: { id: true },
      });

      const available = !existing || existing.id === auth!.user.id;
      res.json({
        available,
        ...(available ? {} : { reason: "Handle is already taken" }),
      });
    } catch (err) {
      next(err);
    }
  },
);

meRouter.patch(
  "/",
  requireAuth,
  validate({ body: updateProfileSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const data = req.body as z.infer<typeof updateProfileSchema>;

      if (data.handle) {
        const existing = await prisma.user.findUnique({
          where: { handle: data.handle },
          select: { id: true },
        });
        if (existing && existing.id !== auth!.user.id) {
          throw new AppError(409, "HANDLE_TAKEN", "That handle is already taken");
        }
      }

      const user = await prisma.user.update({
        where: { id: auth!.user.id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.handle !== undefined ? { handle: data.handle } : {}),
          ...(data.bio !== undefined ? { bio: data.bio } : {}),
        },
        select: userSelect,
      });

      res.json({ user });
    } catch (err) {
      next(err);
    }
  },
);

meRouter.post(
  "/avatar",
  requireAuth,
  upload.single("file"),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      if (!req.file) {
        throw new AppError(400, "FILE_REQUIRED", "An image file is required");
      }

      const uploaded = await storageService.upload({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: "avatars",
      });

      const user = await prisma.user.update({
        where: { id: auth!.user.id },
        data: { image: uploaded.url },
        select: userSelect,
      });

      res.status(201).json({ user, upload: uploaded });
    } catch (err) {
      next(err);
    }
  },
);

meRouter.post(
  "/banner",
  requireAuth,
  upload.single("file"),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      if (!req.file) {
        throw new AppError(400, "FILE_REQUIRED", "An image file is required");
      }

      const uploaded = await storageService.upload({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: "banners",
      });

      const user = await prisma.user.update({
        where: { id: auth!.user.id },
        data: { bannerUrl: uploaded.url },
        select: userSelect,
      });

      res.status(201).json({ user, upload: uploaded });
    } catch (err) {
      next(err);
    }
  },
);

const favoritesBodySchema = z.object({
  tmdbIds: z
    .array(z.number().int().positive())
    .max(4, "You can pick up to 4 favorite films")
    .refine(
      (ids) => new Set(ids).size === ids.length,
      "Favorite films must be unique",
    ),
});

meRouter.put(
  "/favorites",
  requireAuth,
  validate({ body: favoritesBodySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { tmdbIds } = req.body as z.infer<typeof favoritesBodySchema>;
      const userId = auth!.user.id;

      const mediaRecords = await Promise.all(
        tmdbIds.map((tmdbId) => tmdbService.ensureMediaByTmdbId(tmdbId)),
      );

      await prisma.$transaction(async (tx) => {
        await tx.favoriteFilm.deleteMany({ where: { userId } });

        if (mediaRecords.length > 0) {
          await tx.favoriteFilm.createMany({
            data: mediaRecords.map((media, idx) => ({
              userId,
              mediaId: media.id,
              position: idx + 1,
            })),
          });
        }
      });

      const favorites = await prisma.favoriteFilm.findMany({
        where: { userId },
        orderBy: { position: "asc" },
        include: { media: true },
      });

      res.json({
        favorites: favorites.map((fav) => ({
          position: fav.position,
          movie: {
            id: fav.media.id,
            tmdbId: fav.media.tmdbId,
            mediaType: fav.media.mediaType,
            title: fav.media.title,
            overview: fav.media.overview ?? "",
            releaseDate: fav.media.releaseDate
              ? fav.media.releaseDate.toISOString().slice(0, 10)
              : null,
            releaseYear: fav.media.releaseDate
              ? fav.media.releaseDate.getUTCFullYear()
              : null,
            posterPath: fav.media.posterPath,
            backdropPath: fav.media.backdropPath,
            voteAverage: fav.media.voteAverage,
            voteCount: fav.media.voteCount,
          },
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);
