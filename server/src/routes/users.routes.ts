import { NotificationType, PostType } from "@prisma/client";
import { Router } from "express";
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

const handleParamsSchema = z.object({
  handle: z.string().trim().toLowerCase().min(1),
});

const feedQuerySchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

function formatMediaItem(media: {
  id: string;
  tmdbId: number;
  mediaType: string;
  title: string;
  overview: string | null;
  releaseDate: Date | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number | null;
  voteCount: number | null;
}) {
  const isoRelease = media.releaseDate
    ? media.releaseDate.toISOString().slice(0, 10)
    : null;
  return {
    id: media.id,
    tmdbId: media.tmdbId,
    mediaType: media.mediaType,
    title: media.title,
    overview: media.overview ?? "",
    releaseDate: isoRelease,
    releaseYear: media.releaseDate ? media.releaseDate.getUTCFullYear() : null,
    posterPath: media.posterPath,
    backdropPath: media.backdropPath,
    voteAverage: media.voteAverage,
    voteCount: media.voteCount,
  };
}

async function findUserByHandleOrThrow(handle: string) {
  const user = await prisma.user.findUnique({
    where: { handle },
    select: {
      id: true,
      name: true,
      handle: true,
      bio: true,
      image: true,
      bannerUrl: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, "USER_NOT_FOUND", `User @${handle} not found`);
  }

  return user;
}

export const usersRouter = Router();

usersRouter.get(
  "/:handle",
  optionalAuth,
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { handle } = req.params as { handle: string };

      const user = await findUserByHandleOrThrow(handle);

      const [
        favorites,
        watchedCount,
        diaryCount,
        reviewCount,
        watchlistCount,
        likedCount,
        followerCount,
        followingCount,
        followRecord,
      ] = await Promise.all([
        prisma.favoriteFilm.findMany({
          where: { userId: user.id },
          orderBy: { position: "asc" },
          include: { media: true },
        }),
        prisma.userMediaState.count({
          where: { userId: user.id, watched: true },
        }),
        prisma.diaryLog.count({
          where: { userId: user.id },
        }),
        prisma.diaryLog.count({
          where: {
            userId: user.id,
            review: { not: null },
            NOT: { review: "" },
          },
        }),
        prisma.userMediaState.count({
          where: { userId: user.id, watchlisted: true },
        }),
        prisma.userMediaState.count({
          where: { userId: user.id, liked: true },
        }),
        prisma.follow.count({
          where: { followingId: user.id },
        }),
        prisma.follow.count({
          where: { followerId: user.id },
        }),
        auth?.user.id && auth.user.id !== user.id
          ? prisma.follow.findUnique({
              where: {
                followerId_followingId: {
                  followerId: auth.user.id,
                  followingId: user.id,
                },
              },
            })
          : Promise.resolve(null),
      ]);

      res.json({
        profile: {
          ...user,
          createdAt: user.createdAt.toISOString(),
          isOwnProfile: auth?.user.id === user.id,
          isFollowing: Boolean(followRecord),
          stats: {
            watchedCount,
            diaryCount,
            reviewCount,
            watchlistCount,
            likedCount,
            followerCount,
            followingCount,
          },
          favorites: favorites.map((fav) => ({
            position: fav.position,
            movie: formatMediaItem(fav.media),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/diary",
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { handle } = req.params as { handle: string };
      const user = await findUserByHandleOrThrow(handle);

      const logs = await prisma.diaryLog.findMany({
        where: { userId: user.id },
        orderBy: [{ watchedDate: "desc" }, { createdAt: "desc" }],
        take: 100,
        include: { media: true },
      });

      res.json({
        entries: logs.map((log) => ({
          id: log.id,
          watchedDate: log.watchedDate.toISOString().slice(0, 10),
          isRewatch: log.isRewatch,
          rating: log.rating,
          review: log.review,
          hasSpoilers: log.hasSpoilers,
          createdAt: log.createdAt.toISOString(),
          movie: formatMediaItem(log.media),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/reviews",
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { handle } = req.params as { handle: string };
      const user = await findUserByHandleOrThrow(handle);

      const logs = await prisma.diaryLog.findMany({
        where: {
          userId: user.id,
          review: { not: null },
          NOT: { review: "" },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        include: { media: true },
      });

      res.json({
        reviews: logs.map((log) => ({
          id: log.id,
          watchedDate: log.watchedDate.toISOString().slice(0, 10),
          isRewatch: log.isRewatch,
          rating: log.rating,
          review: log.review ?? "",
          hasSpoilers: log.hasSpoilers,
          createdAt: log.createdAt.toISOString(),
          movie: formatMediaItem(log.media),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/films",
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { handle } = req.params as { handle: string };
      const user = await findUserByHandleOrThrow(handle);

      const states = await prisma.userMediaState.findMany({
        where: { userId: user.id, watched: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
        include: { media: true },
      });

      res.json({
        films: states.map((s) => ({
          watched: s.watched,
          liked: s.liked,
          rating: s.rating,
          watchedAt: s.watchedAt?.toISOString() ?? null,
          movie: formatMediaItem(s.media),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/watchlist",
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { handle } = req.params as { handle: string };
      const user = await findUserByHandleOrThrow(handle);

      const states = await prisma.userMediaState.findMany({
        where: { userId: user.id, watchlisted: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
        include: { media: true },
      });

      res.json({
        films: states.map((s) => ({
          updatedAt: s.updatedAt.toISOString(),
          movie: formatMediaItem(s.media),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/likes",
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { handle } = req.params as { handle: string };
      const user = await findUserByHandleOrThrow(handle);

      const states = await prisma.userMediaState.findMany({
        where: { userId: user.id, liked: true },
        orderBy: { updatedAt: "desc" },
        take: 100,
        include: { media: true },
      });

      res.json({
        films: states.map((s) => ({
          rating: s.rating,
          updatedAt: s.updatedAt.toISOString(),
          movie: formatMediaItem(s.media),
        })),
      });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.post(
  "/:handle/follow",
  requireAuth,
  validate({ params: handleParamsSchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { handle } = req.params as { handle: string };
      const followerId = auth!.user.id;

      const target = await findUserByHandleOrThrow(handle);
      if (target.id === followerId) {
        throw new AppError(400, "CANNOT_FOLLOW_SELF", "You cannot follow yourself");
      }

      const existing = await prisma.follow.findUnique({
        where: {
          followerId_followingId: { followerId, followingId: target.id },
        },
      });

      let following: boolean;
      if (existing) {
        await prisma.follow.delete({
          where: {
            followerId_followingId: { followerId, followingId: target.id },
          },
        });
        following = false;
      } else {
        await prisma.follow.create({
          data: { followerId, followingId: target.id },
        });
        following = true;
        void createNotification({
          recipientId: target.id,
          actorId: followerId,
          type: NotificationType.FOLLOW,
        });
      }

      const followerCount = await prisma.follow.count({
        where: { followingId: target.id },
      });

      res.json({ following, followerCount });
    } catch (err) {
      next(err);
    }
  },
);

usersRouter.get(
  "/:handle/posts",
  optionalAuth,
  validate({ params: handleParamsSchema, query: feedQuerySchema }),
  async (req, res, next) => {
    try {
      const { auth } = req as AuthenticatedRequest;
      const { handle } = req.params as { handle: string };
      const { cursor, limit } = req.query as unknown as z.infer<
        typeof feedQuerySchema
      >;

      const user = await findUserByHandleOrThrow(handle);

      const raw = await prisma.post.findMany({
        where: {
          authorId: user.id,
          type: {
            in: [PostType.POST, PostType.LOG, PostType.REPOST, PostType.QUOTE],
          },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: postInclude,
      });

      const hasMore = raw.length > limit;
      const slice = hasMore ? raw.slice(0, limit) : raw;
      const items = await serializePosts(slice, auth?.user.id);

      res.json({
        items,
        nextCursor: hasMore ? slice[slice.length - 1]?.id ?? null : null,
      });
    } catch (err) {
      next(err);
    }
  },
);
