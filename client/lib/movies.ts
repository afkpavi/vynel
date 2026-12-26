import { apiFetch } from "./api";

export interface MovieSummary {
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
};
