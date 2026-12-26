"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Clock,
  Eye,
  Film,
  Heart,
  NotebookPen,
  Star,
  User,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movies/movie-poster-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import {
  formatRuntime,
  moviesApi,
  tmdbImageUrl,
  type MovieDetailResult,
} from "@/lib/movies";

export default function MovieDetailPage() {
  const params = useParams<{ tmdbId: string }>();
  const tmdbId = params?.tmdbId;

  const [data, setData] = useState<MovieDetailResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!tmdbId) return;
    let cancelled = false;

    async function loadMovie() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await moviesApi.detail(tmdbId);
        if (!cancelled) setData(res);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError("Unable to load movie details.");
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    loadMovie();
    return () => {
      cancelled = true;
    };
  }, [tmdbId]);

  if (isLoading) {
    return (
      <div className="space-y-8 pb-12">
        <Skeleton className="h-64 w-full rounded-none sm:h-80" />
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 sm:flex-row">
            <Skeleton className="aspect-[2/3] w-44 shrink-0 rounded-xl sm:w-52" />
            <div className="flex-1 space-y-4 pt-2">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto mb-3 size-9 text-destructive" />
        <h1 className="font-serif text-3xl">Film not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? "We couldn't find details for this film."}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/discover">
            <ArrowLeft className="size-4" />
            Back to Discover
          </Link>
        </Button>
      </div>
    );
  }

  const { movie, directors, cast, recommendations, vynelStats } = data;
  const backdropUrl = tmdbImageUrl(movie.backdropPath, "w1280");
  const posterUrl = tmdbImageUrl(movie.posterPath, "w500");
  const runtimeLabel = formatRuntime(movie.runtime);

  return (
    <div className="pb-16">
      {/* Backdrop Hero */}
      <div className="relative h-60 w-full overflow-hidden bg-card sm:h-80 lg:h-96">
        {backdropUrl ? (
          <Image
            src={backdropUrl}
            alt={movie.title}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-55"
          />
        ) : (
          <div className="size-full bg-gradient-to-br from-secondary via-card to-background" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-background/80 via-transparent to-background/60" />

        <div className="absolute left-4 top-4 z-10 sm:left-6">
          <Button
            asChild
            variant="secondary"
            size="sm"
            className="bg-background/70 backdrop-blur-md hover:bg-background/90"
          >
            <Link href="/discover">
              <ArrowLeft className="size-4" />
              Discover
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto -mt-28 max-w-5xl px-4 sm:-mt-36 sm:px-6 relative z-10 space-y-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
          {/* Poster */}
          <div className="mx-auto w-44 shrink-0 sm:w-52 md:mx-0">
            <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-border bg-card shadow-2xl shadow-black/60">
              {posterUrl ? (
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  priority
                  sizes="220px"
                  className="object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-secondary text-muted-foreground">
                  <Film className="size-10 opacity-50" />
                </div>
              )}
            </div>
          </div>

          {/* Title, Metadata & Overview */}
          <div className="flex-1 space-y-5 pt-1">
            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-serif text-4xl leading-tight tracking-tight sm:text-5xl">
                  {movie.title}
                </h1>
                {movie.releaseYear && (
                  <span className="text-xl font-light text-muted-foreground">
                    {movie.releaseYear}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {directors.length > 0 && (
                  <span>
                    Directed by{" "}
                    <span className="font-medium text-foreground">
                      {directors.map((d) => d.name).join(", ")}
                    </span>
                  </span>
                )}
                {runtimeLabel && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3.5" />
                    {runtimeLabel}
                  </span>
                )}
              </div>
            </div>

            {movie.tagline && (
              <p className="font-serif text-lg italic text-primary/90">
                &ldquo;{movie.tagline}&rdquo;
              </p>
            )}

            {movie.overview && (
              <p className="max-w-2xl text-sm leading-relaxed text-foreground/90 sm:text-base">
                {movie.overview}
              </p>
            )}

            {movie.genres.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {movie.genres.map((genre) => (
                  <span
                    key={genre}
                    className="rounded-full border border-border bg-secondary/70 px-3 py-1 text-xs font-medium text-secondary-foreground"
                  >
                    {genre}
                  </span>
                ))}
              </div>
            )}

            {/* Ratings + Quick Actions Bar (Phase 3 hooks) */}
            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <Card className="bg-card/80">
                <CardContent className="flex items-center justify-between gap-4 p-4">
                  <div className="space-y-0.5">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Vynel Rating
                    </p>
                    <div className="flex items-baseline gap-1.5">
                      <Star className="size-4 fill-primary text-primary self-center" />
                      <span className="text-xl font-semibold">
                        {vynelStats.averageRating !== null
                          ? vynelStats.averageRating.toFixed(1)
                          : "—"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        / 5 ({vynelStats.ratingCount})
                      </span>
                    </div>
                  </div>
                  <Separator orientation="vertical" className="h-10" />
                  <div className="space-y-0.5 text-right">
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      TMDB
                    </p>
                    <p className="text-xl font-semibold">
                      {movie.voteAverage !== null
                        ? movie.voteAverage.toFixed(1)
                        : "—"}
                      <span className="text-xs font-normal text-muted-foreground">
                        {" "}
                        / 10
                      </span>
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card/80">
                <CardContent className="flex flex-col justify-between gap-2.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      disabled
                      title="Available in Phase 3"
                    >
                      <Eye className="size-4" />
                      Watch
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      disabled
                      title="Available in Phase 3"
                    >
                      <Heart className="size-4" />
                      Like
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      disabled
                      title="Available in Phase 3"
                    >
                      <Bookmark className="size-4" />
                      List
                    </Button>
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    disabled
                    title="Available in Phase 3"
                  >
                    <NotebookPen className="size-4" />
                    Log or Review (Phase 3)
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Top Cast */}
        {cast.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl tracking-tight">Top Cast</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {cast.map((person) => {
                const profileUrl = tmdbImageUrl(person.profilePath, "w185");
                return (
                  <div
                    key={person.id}
                    className="overflow-hidden rounded-lg border border-border bg-card/60"
                  >
                    <div className="relative aspect-[3/4] w-full bg-secondary/40">
                      {profileUrl ? (
                        <Image
                          src={profileUrl}
                          alt={person.name}
                          fill
                          sizes="160px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center text-muted-foreground">
                          <User className="size-8 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {person.name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {person.character}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Recommendations */}
        {recommendations.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl tracking-tight">
              More Like This
            </h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
              {recommendations.map((rec) => (
                <MoviePosterCard key={rec.tmdbId} movie={rec} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
