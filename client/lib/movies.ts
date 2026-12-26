import { apiFetch } from "./api";

export interface MovieSummary {
  id?: string;
  tmdbId: number;
  mediaType: "MOVIE";
  title: string;
  overview: string;
  releaseDate: string | null;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  voteAverage: number | null;
  voteCount: number | null;
}

export interface PaginatedMovies {
  page: number;
  totalPages: number;
  totalResults: number;
  results: MovieSummary[];
}

export interface MovieCastMember {
  id: number;
  name: string;
  character: string;
  profilePath: string | null;
}

export interface ViewerMovieState {
  watched: boolean;
  liked: boolean;
  watchlisted: boolean;
  rating: number | null;
  logCount: number;
}

export interface MovieReviewItem {
  id: string;
  watchedDate: string;
  isRewatch: boolean;
  rating: number | null;
  review: string;
  hasSpoilers: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    handle: string | null;
    image: string | null;
  };
}

export interface MovieDetailResult {
  movie: {
    id: string;
    tmdbId: number;
    mediaType: "MOVIE";
    title: string;
    originalTitle: string | null;
    tagline: string | null;
    overview: string | null;
    releaseDate: string | null;
    releaseYear: number | null;
    runtime: number | null;
    posterPath: string | null;
    backdropPath: string | null;
    genres: string[];
    voteAverage: number | null;
    voteCount: number | null;
  };
  directors: { id: number; name: string }[];
  cast: MovieCastMember[];
  recommendations: MovieSummary[];
  vynelStats: {
    averageRating: number | null;
    ratingCount: number;
    logCount: number;
  };
  viewerState: ViewerMovieState | null;
  recentReviews: MovieReviewItem[];
}

export interface DiaryEntryItem {
  id: string;
  watchedDate: string;
  isRewatch: boolean;
  rating: number | null;
  review: string | null;
  hasSpoilers: boolean;
  createdAt: string;
  movie: MovieSummary;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  handle: string | null;
  bio: string | null;
  image: string | null;
  bannerUrl: string | null;
  createdAt: string;
  isOwnProfile: boolean;
  isFollowing: boolean;
  stats: {
    watchedCount: number;
    diaryCount: number;
    reviewCount: number;
    watchlistCount: number;
    likedCount: number;
    followerCount: number;
    followingCount: number;
  };
  favorites: {
    position: number;
    movie: MovieSummary;
  }[];
}

export type TmdbImageSize =
  | "w185"
  | "w342"
  | "w500"
  | "w780"
  | "w1280"
  | "original";

export function tmdbImageUrl(
  path: string | null | undefined,
  size: TmdbImageSize = "w500",
): string | null {
  if (!path) return null;
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export function formatRuntime(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export const moviesApi = {
  trending: (window: "day" | "week" = "week", page = 1) =>
    apiFetch<PaginatedMovies>(
      `/api/movies/trending?window=${window}&page=${page}`,
    ),

  popular: (page = 1) =>
    apiFetch<PaginatedMovies>(`/api/movies/popular?page=${page}`),

  topRated: (page = 1) =>
    apiFetch<PaginatedMovies>(`/api/movies/top-rated?page=${page}`),

  search: (query: string, page = 1) =>
    apiFetch<PaginatedMovies>(
      `/api/movies/search?q=${encodeURIComponent(query)}&page=${page}`,
    ),

  detail: (tmdbId: number | string) =>
    apiFetch<MovieDetailResult>(`/api/movies/${tmdbId}`),

  updateState: (
    tmdbId: number | string,
    payload: {
      watched?: boolean;
      liked?: boolean;
      watchlisted?: boolean;
      rating?: number | null;
    },
  ) =>
    apiFetch<{
      state: ViewerMovieState;
      vynelStats: MovieDetailResult["vynelStats"];
    }>(`/api/movies/${tmdbId}/state`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
};

export const logsApi = {
  create: (payload: {
    tmdbId: number;
    watchedDate: string;
    isRewatch: boolean;
    rating: number | null;
    review: string | null;
    hasSpoilers: boolean;
  }) =>
    apiFetch<{ log: DiaryEntryItem }>("/api/logs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (
    logId: string,
    payload: {
      watchedDate?: string;
      isRewatch?: boolean;
      rating?: number | null;
      review?: string | null;
      hasSpoilers?: boolean;
    },
  ) =>
    apiFetch<{ log: DiaryEntryItem }>(`/api/logs/${logId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  remove: (logId: string) =>
    apiFetch<void>(`/api/logs/${logId}`, {
      method: "DELETE",
    }),
};

export const usersApi = {
  profile: (handle: string) =>
    apiFetch<{ profile: PublicUserProfile }>(
      `/api/users/${encodeURIComponent(handle)}`,
    ),

  diary: (handle: string) =>
    apiFetch<{ entries: DiaryEntryItem[] }>(
      `/api/users/${encodeURIComponent(handle)}/diary`,
    ),

  reviews: (handle: string) =>
    apiFetch<{ reviews: (DiaryEntryItem & { review: string })[] }>(
      `/api/users/${encodeURIComponent(handle)}/reviews`,
    ),

  films: (handle: string) =>
    apiFetch<{
      films: {
        watched: boolean;
        liked: boolean;
        rating: number | null;
        watchedAt: string | null;
        movie: MovieSummary;
      }[];
    }>(`/api/users/${encodeURIComponent(handle)}/films`),

  watchlist: (handle: string) =>
    apiFetch<{ films: { updatedAt: string; movie: MovieSummary }[] }>(
      `/api/users/${encodeURIComponent(handle)}/watchlist`,
    ),

  likes: (handle: string) =>
    apiFetch<{
      films: { rating: number | null; updatedAt: string; movie: MovieSummary }[];
    }>(`/api/users/${encodeURIComponent(handle)}/likes`),

  updateFavorites: (tmdbIds: number[]) =>
    apiFetch<{ favorites: PublicUserProfile["favorites"] }>(
      "/api/me/favorites",
      {
        method: "PUT",
        body: JSON.stringify({ tmdbIds }),
      },
    ),
};
