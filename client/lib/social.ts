import { apiFetch } from "./api";

export type PostType = "POST" | "LOG" | "REPOST" | "QUOTE" | "REPLY";

export interface PostAuthor {
  id: string;
  name: string;
  handle: string | null;
  image: string | null;
}

export interface PostMediaTag {
  id: string;
  tmdbId: number;
  title: string;
  posterPath: string | null;
  releaseYear: number | null;
}

export interface PostDiaryLog {
  id: string;
  watchedDate: string;
  isRewatch: boolean;
  rating: number | null;
  review: string | null;
  hasSpoilers: boolean;
}

export interface EmbeddedFeedPost {
  id: string;
  type: PostType;
  content: string | null;
  createdAt: string;
  parentId: string | null;
  rootId: string | null;
  parentAuthorHandle: string | null;
  author: PostAuthor;
  media: PostMediaTag | null;
  diaryLog: PostDiaryLog | null;
  attachments: { id: string; url: string; order: number }[];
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

export interface FeedPost extends EmbeddedFeedPost {
  repostOf: EmbeddedFeedPost | null;
}

export interface FeedPageResponse {
  items: FeedPost[];
  nextCursor: string | null;
}

export interface ThreadDetailResponse {
  post: FeedPost;
  ancestors: FeedPost[];
  replies: FeedPost[];
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const seconds = Math.max(0, Math.floor(diffMs / 1000));
  if (seconds < 60) return "now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(isoDate).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export const postsApi = {
  uploadImages: (files: File[]) => {
    const formData = new FormData();
    for (const file of files) {
      formData.append("files", file);
    }
    return apiFetch<{ attachments: { key: string; url: string }[] }>(
      "/api/posts/upload",
      {
        method: "POST",
        body: formData,
      },
    );
  },

  create: (payload: {
    content?: string;
    imageUrls?: string[];
    tmdbId?: number | null;
    quoteOfId?: string | null;
    parentId?: string | null;
  }) =>
    apiFetch<{ post: FeedPost }>("/api/posts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  thread: (postId: string) =>
    apiFetch<ThreadDetailResponse>(`/api/posts/${encodeURIComponent(postId)}`),

  toggleLike: (postId: string) =>
    apiFetch<{ liked: boolean; likeCount: number }>(
      `/api/posts/${encodeURIComponent(postId)}/like`,
      { method: "POST" },
    ),

  toggleBookmark: (postId: string) =>
    apiFetch<{ bookmarked: boolean }>(
      `/api/posts/${encodeURIComponent(postId)}/bookmark`,
      { method: "POST" },
    ),

  toggleRepost: (postId: string) =>
    apiFetch<{ reposted: boolean; repostCount: number }>(
      `/api/posts/${encodeURIComponent(postId)}/repost`,
      { method: "POST" },
    ),

  remove: (postId: string) =>
    apiFetch<void>(`/api/posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
    }),
};

export const feedApi = {
  following: (cursor?: string | null) =>
    apiFetch<FeedPageResponse>(
      `/api/feed/following${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),

  explore: (cursor?: string | null) =>
    apiFetch<FeedPageResponse>(
      `/api/feed/explore${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),

  bookmarks: (cursor?: string | null) =>
    apiFetch<FeedPageResponse>(
      `/api/feed/bookmarks${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),

  userPosts: (handle: string, cursor?: string | null) =>
    apiFetch<FeedPageResponse>(
      `/api/users/${encodeURIComponent(handle)}/posts${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`,
    ),

  toggleFollow: (handle: string) =>
    apiFetch<{ following: boolean; followerCount: number }>(
      `/api/users/${encodeURIComponent(handle)}/follow`,
      { method: "POST" },
    ),
};
