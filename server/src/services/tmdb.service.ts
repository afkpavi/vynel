import { MediaType } from "@prisma/client";
import { env } from "../config/env.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

const TMDB_BASE_URL = "https://api.themoviedb.org/3";

interface TmdbMovieListItem {
  id: number;
  title: string;
  original_title?: string;
  overview?: string;
  release_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
}

interface TmdbPaginatedResponse<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

interface TmdbMovieDetailResponse {
  id: number;
  title: string;
  original_title?: string;
  tagline?: string;
  overview?: string;
  release_date?: string;
  runtime?: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  genres?: { id: number; name: string }[];
  vote_average?: number;
  vote_count?: number;
  credits?: {
    cast: {
      id: number;
      name: string;
      character: string;
      profile_path: string | null;
      order: number;
    }[];
    crew: {
      id: number;
      name: string;
      job: string;
      department: string;
      profile_path: string | null;
    }[];
  };
  recommendations?: TmdbPaginatedResponse<TmdbMovieListItem>;
}

export interface MovieSummary {
  tmdbId: number;
  mediaType: MediaType;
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
    mediaType: MediaType;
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

function parseReleaseYear(releaseDate?: string | null): number | null {
  if (!releaseDate || releaseDate.length < 4) return null;
  const year = Number(releaseDate.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

function parseReleaseDate(releaseDate?: string | null): Date | null {
  if (!releaseDate) return null;
  const parsed = new Date(releaseDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function mapMovieSummary(item: TmdbMovieListItem): MovieSummary {
  const releaseDate = item.release_date || null;
  return {
    tmdbId: item.id,
    mediaType: MediaType.MOVIE,
    title: item.title,
    overview: item.overview ?? "",
    releaseDate,
    releaseYear: parseReleaseYear(releaseDate),
    posterPath: item.poster_path ?? null,
    backdropPath: item.backdrop_path ?? null,
    voteAverage:
      typeof item.vote_average === "number"
        ? Math.round(item.vote_average * 10) / 10
        : null,
    voteCount: typeof item.vote_count === "number" ? item.vote_count : null,
  };
}

async function tmdbFetch<T>(
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const apiKey = env.TMDB_API_KEY.trim();
  if (!apiKey) {
    throw new AppError(
      503,
      "TMDB_NOT_CONFIGURED",
      "TMDB_API_KEY is not configured on the server",
    );
  }

  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  url.searchParams.set("language", "en-US");

  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  // Support both TMDB v4 Read Access Token (JWT) and v3 API Key
  const isBearerToken = apiKey.startsWith("eyJ") || apiKey.length > 40;
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (isBearerToken) {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set("api_key", apiKey);
  }

  const response = await fetch(url, { headers });

  if (response.status === 404) {
    throw new AppError(404, "MOVIE_NOT_FOUND", "Movie not found on TMDB");
  }

  if (response.status === 401) {
    throw new AppError(
      502,
      "TMDB_AUTH_FAILED",
      "TMDB authentication failed — check TMDB_API_KEY in server/.env",
    );
  }

  if (!response.ok) {
    throw new AppError(
      502,
      "TMDB_UPSTREAM_ERROR",
      `TMDB request failed with status ${response.status}`,
    );
  }

  return (await response.json()) as T;
}

export const tmdbService = {
  async searchMovies(query: string, page = 1): Promise<PaginatedMovies> {
    const data = await tmdbFetch<TmdbPaginatedResponse<TmdbMovieListItem>>(
      "/search/movie",
      {
        query,
        page,
        include_adult: "false",
      },
    );

    return {
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
      results: data.results.map(mapMovieSummary),
    };
  },

  async getTrendingMovies(
    window: "day" | "week" = "week",
    page = 1,
  ): Promise<PaginatedMovies> {
    const data = await tmdbFetch<TmdbPaginatedResponse<TmdbMovieListItem>>(
      `/trending/movie/${window}`,
      { page },
    );

    return {
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
      results: data.results.map(mapMovieSummary),
    };
  },

  async getPopularMovies(page = 1): Promise<PaginatedMovies> {
    const data = await tmdbFetch<TmdbPaginatedResponse<TmdbMovieListItem>>(
      "/movie/popular",
      { page },
    );

    return {
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
      results: data.results.map(mapMovieSummary),
    };
  },

  async getTopRatedMovies(page = 1): Promise<PaginatedMovies> {
    const data = await tmdbFetch<TmdbPaginatedResponse<TmdbMovieListItem>>(
      "/movie/top_rated",
      { page },
    );

    return {
      page: data.page,
      totalPages: Math.min(data.total_pages, 500),
      totalResults: data.total_results,
      results: data.results.map(mapMovieSummary),
    };
  },

  async getMovieDetail(tmdbId: number): Promise<MovieDetailResult> {
    const data = await tmdbFetch<TmdbMovieDetailResponse>(`/movie/${tmdbId}`, {
      append_to_response: "credits,recommendations",
    });

    const genreNames = (data.genres ?? []).map((g) => g.name);
    const releaseDateObj = parseReleaseDate(data.release_date);
    const voteAverage =
      typeof data.vote_average === "number"
        ? Math.round(data.vote_average * 10) / 10
        : null;

    const media = await prisma.media.upsert({
      where: {
        tmdbId_mediaType: {
          tmdbId: data.id,
          mediaType: MediaType.MOVIE,
        },
      },
      create: {
        tmdbId: data.id,
        mediaType: MediaType.MOVIE,
        title: data.title,
        originalTitle: data.original_title ?? null,
        tagline: data.tagline || null,
        overview: data.overview || null,
        releaseDate: releaseDateObj,
        runtime: data.runtime ?? null,
        posterPath: data.poster_path ?? null,
        backdropPath: data.backdrop_path ?? null,
        genres: genreNames,
        voteAverage,
        voteCount: data.vote_count ?? null,
        cachedAt: new Date(),
      },
      update: {
        title: data.title,
        originalTitle: data.original_title ?? null,
        tagline: data.tagline || null,
        overview: data.overview || null,
        releaseDate: releaseDateObj,
        runtime: data.runtime ?? null,
        posterPath: data.poster_path ?? null,
        backdropPath: data.backdrop_path ?? null,
        genres: genreNames,
        voteAverage,
        voteCount: data.vote_count ?? null,
        cachedAt: new Date(),
      },
    });

    const directors = (data.credits?.crew ?? [])
      .filter((member) => member.job === "Director")
      .map((member) => ({ id: member.id, name: member.name }));

    const cast: MovieCastMember[] = (data.credits?.cast ?? [])
      .sort((a, b) => a.order - b.order)
      .slice(0, 12)
      .map((member) => ({
        id: member.id,
        name: member.name,
        character: member.character,
        profilePath: member.profile_path ?? null,
      }));

    const recommendations = (data.recommendations?.results ?? [])
      .slice(0, 10)
      .map(mapMovieSummary);

    const isoRelease = media.releaseDate
      ? media.releaseDate.toISOString().slice(0, 10)
      : null;

    return {
      movie: {
        id: media.id,
        tmdbId: media.tmdbId,
        mediaType: media.mediaType,
        title: media.title,
        originalTitle: media.originalTitle,
        tagline: media.tagline,
        overview: media.overview,
        releaseDate: isoRelease,
        releaseYear: parseReleaseYear(isoRelease),
        runtime: media.runtime,
        posterPath: media.posterPath,
        backdropPath: media.backdropPath,
        genres: media.genres,
        voteAverage: media.voteAverage,
        voteCount: media.voteCount,
      },
      directors,
      cast,
      recommendations,
      vynelStats: {
        averageRating: null,
        ratingCount: 0,
        logCount: 0,
      },
    };
  },
};
