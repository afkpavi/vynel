import { PostType, Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma.js";

const authorSelect = {
  id: true,
  name: true,
  handle: true,
  image: true,
} as const;

const mediaSelect = {
  id: true,
  tmdbId: true,
  title: true,
  posterPath: true,
  releaseDate: true,
} as const;

const diaryLogSelect = {
  id: true,
  watchedDate: true,
  isRewatch: true,
  rating: true,
  review: true,
  hasSpoilers: true,
} as const;

const embeddedPostInclude = {
  author: { select: authorSelect },
  media: { select: mediaSelect },
  diaryLog: { select: diaryLogSelect },
  attachments: {
    orderBy: { order: "asc" as const },
    select: { id: true, url: true, order: true },
  },
  parent: {
    select: {
      id: true,
      author: { select: { handle: true, name: true } },
    },
  },
  _count: {
    select: {
      likes: true,
      replies: true,
      reposts: true,
      bookmarks: true,
    },
  },
} satisfies Prisma.PostInclude;

export const postInclude = {
  ...embeddedPostInclude,
  repostOf: {
    include: embeddedPostInclude,
  },
} satisfies Prisma.PostInclude;

type RawEmbeddedPost = Prisma.PostGetPayload<{
  include: typeof embeddedPostInclude;
}>;

export type RawFeedPost = Prisma.PostGetPayload<{
  include: typeof postInclude;
}>;

export interface SerializedPost {
  id: string;
  type: PostType;
  content: string | null;
  createdAt: string;
  parentId: string | null;
  rootId: string | null;
  parentAuthorHandle: string | null;
  author: {
    id: string;
    name: string;
    handle: string | null;
    image: string | null;
  };
  media: {
    id: string;
    tmdbId: number;
    title: string;
    posterPath: string | null;
    releaseYear: number | null;
  } | null;
  diaryLog: {
    id: string;
    watchedDate: string;
    isRewatch: boolean;
    rating: number | null;
    review: string | null;
    hasSpoilers: boolean;
  } | null;
  attachments: {
    id: string;
    url: string;
    order: number;
  }[];
  repostOf: Omit<SerializedPost, "repostOf"> | null;
  counts: {
    likes: number;
    replies: number;
    reposts: number;
    bookmarks: number;
  };
  viewer: {
    liked: boolean;
    reposted: boolean;
    bookmarked: boolean;
  };
}

function mapBasePost(
  post: RawEmbeddedPost,
  likedSet: Set<string>,
  repostedSet: Set<string>,
  bookmarkedSet: Set<string>,
): Omit<SerializedPost, "repostOf"> {
  return {
    id: post.id,
    type: post.type,
    content: post.content,
    createdAt: post.createdAt.toISOString(),
    parentId: post.parentId,
    rootId: post.rootId,
    parentAuthorHandle: post.parent?.author.handle ?? null,
    author: post.author,
    media: post.media
      ? {
          id: post.media.id,
          tmdbId: post.media.tmdbId,
          title: post.media.title,
          posterPath: post.media.posterPath,
          releaseYear: post.media.releaseDate
            ? post.media.releaseDate.getUTCFullYear()
            : null,
        }
      : null,
    diaryLog: post.diaryLog
      ? {
          id: post.diaryLog.id,
          watchedDate: post.diaryLog.watchedDate.toISOString().slice(0, 10),
          isRewatch: post.diaryLog.isRewatch,
          rating: post.diaryLog.rating,
          review: post.diaryLog.review,
          hasSpoilers: post.diaryLog.hasSpoilers,
        }
      : null,
    attachments: post.attachments,
    counts: {
      likes: post._count.likes,
      replies: post._count.replies,
      reposts: post._count.reposts,
      bookmarks: post._count.bookmarks,
    },
    viewer: {
      liked: likedSet.has(post.id),
      reposted: repostedSet.has(post.id),
      bookmarked: bookmarkedSet.has(post.id),
    },
  };
}

export async function serializePosts(
  posts: RawFeedPost[],
  viewerUserId?: string,
): Promise<SerializedPost[]> {
  if (posts.length === 0) return [];

  const postIds = new Set<string>();
  for (const post of posts) {
    postIds.add(post.id);
    if (post.repostOf) {
      postIds.add(post.repostOf.id);
    }
  }

  const allIds = Array.from(postIds);
  const likedSet = new Set<string>();
  const repostedSet = new Set<string>();
  const bookmarkedSet = new Set<string>();

  if (viewerUserId && allIds.length > 0) {
    const [likes, reposts, bookmarks] = await Promise.all([
      prisma.postLike.findMany({
        where: { userId: viewerUserId, postId: { in: allIds } },
        select: { postId: true },
      }),
      prisma.post.findMany({
        where: {
          authorId: viewerUserId,
          type: PostType.REPOST,
          repostOfId: { in: allIds },
        },
        select: { repostOfId: true },
      }),
      prisma.postBookmark.findMany({
        where: { userId: viewerUserId, postId: { in: allIds } },
        select: { postId: true },
      }),
    ]);

    for (const l of likes) likedSet.add(l.postId);
    for (const r of reposts) {
      if (r.repostOfId) repostedSet.add(r.repostOfId);
    }
    for (const b of bookmarks) bookmarkedSet.add(b.postId);
  }

  return posts.map((post) => ({
    ...mapBasePost(post, likedSet, repostedSet, bookmarkedSet),
    repostOf: post.repostOf
      ? mapBasePost(post.repostOf, likedSet, repostedSet, bookmarkedSet)
      : null,
  }));
}
