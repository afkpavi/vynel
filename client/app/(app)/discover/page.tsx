"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Film,
  Flame,
  Loader2,
  Search,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { MovieGridSkeleton } from "@/components/movies/movie-grid-skeleton";
import { MoviePosterCard } from "@/components/movies/movie-poster-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { moviesApi, type MovieSummary } from "@/lib/movies";
import { cn } from "@/lib/utils";

type DiscoverCategory = "trending" | "popular" | "top-rated";

const CATEGORIES: {
  id: DiscoverCategory;
  label: string;
  icon: typeof TrendingUp;
}[] = [
  { id: "trending", label: "Trending", icon: TrendingUp },
  { id: "popular", label: "Popular", icon: Flame },
  { id: "top-rated", label: "Top Rated", icon: Star },
];

function DiscoverContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";

  const [category, setCategory] = useState<DiscoverCategory>("trending");
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());

  const [movies, setMovies] = useState<MovieSummary[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null,
  );

  // Debounce search input & keep URL query in sync
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedQuery(next);
      const url = next ? `/discover?q=${encodeURIComponent(next)}` : "/discover";
      router.replace(url, { scroll: false });
    }, 350);

    return () => clearTimeout(timer);
  }, [router, searchInput]);

  // Fetch page 1 whenever query or category changes
  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setIsLoading(true);
      setError(null);
      setPage(1);

      try {
        const res = debouncedQuery
          ? await moviesApi.search(debouncedQuery, 1)
          : category === "trending"
            ? await moviesApi.trending("week", 1)
            : category === "popular"
              ? await moviesApi.popular(1)
              : await moviesApi.topRated(1);

        if (cancelled) return;
        setMovies(res.results);
        setTotalPages(res.totalPages);
        setTotalResults(res.totalResults);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError({ code: err.code, message: err.message });
        } else {
          setError({
            code: "NETWORK_ERROR",
            message: "Unable to reach the Vynel server.",
          });
        }
        setMovies([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadInitial();
    return () => {
      cancelled = true;
    };
  }, [category, debouncedQuery]);

  async function handleLoadMore() {
    if (isLoadingMore || page >= totalPages) return;
    const nextPage = page + 1;
    setIsLoadingMore(true);

    try {
      const res = debouncedQuery
        ? await moviesApi.search(debouncedQuery, nextPage)
        : category === "trending"
          ? await moviesApi.trending("week", nextPage)
          : category === "popular"
            ? await moviesApi.popular(nextPage)
            : await moviesApi.topRated(nextPage);

      setMovies((prev) => {
        const seen = new Set(prev.map((m) => m.tmdbId));
        const uniqueNext = res.results.filter((m) => !seen.has(m.tmdbId));
        return [...prev, ...uniqueNext];
      });
      setPage(nextPage);
      setTotalPages(res.totalPages);
    } catch (err) {
      if (err instanceof ApiError) {
        setError({ code: err.code, message: err.message });
      }
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      {/* Header + Search */}
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif text-4xl tracking-tight">Discover Films</h1>
          <p className="text-sm text-muted-foreground">
            Search the catalog or explore what cinephiles are watching.
          </p>
        </div>

        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search movies by title..."
            aria-label="Search movies"
            className="h-11 pl-10 pr-10 bg-card/80"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Category Tabs */}
        {!debouncedQuery ? (
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((item) => {
              const Icon = item.icon;
              const isActive = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer",
                    isActive
                      ? "border-primary/50 bg-primary/15 text-primary"
                      : "border-border bg-card/60 text-muted-foreground hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {isLoading
              ? `Searching for "${debouncedQuery}"...`
              : `${totalResults.toLocaleString()} result${totalResults === 1 ? "" : "s"} for "${debouncedQuery}"`}
          </p>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <MovieGridSkeleton />
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center">
          <AlertCircle className="mx-auto mb-3 size-8 text-destructive" />
          <h2 className="text-base font-semibold">
            {error.code === "TMDB_NOT_CONFIGURED"
              ? "TMDB API key required"
              : "Could not load movies"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            {error.code === "TMDB_NOT_CONFIGURED"
              ? "Add your TMDB API key (v3 key or v4 Read Access Token) to TMDB_API_KEY in server/.env and restart the server."
              : error.message}
          </p>
        </div>
      ) : movies.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card/40 p-12 text-center">
          <Film className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">No films found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Try a different title or clear your search to browse trending films.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
            {movies.map((movie, idx) => (
              <MoviePosterCard
                key={movie.tmdbId}
                movie={movie}
                priority={idx < 5}
              />
            ))}
          </div>

          {page < totalPages && (
            <div className="flex justify-center pt-2">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
              >
                {isLoadingMore && <Loader2 className="animate-spin" />}
                Load more films
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
          <MovieGridSkeleton />
        </div>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}
