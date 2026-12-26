"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Clock,
  Eye,
  Film,
  Heart,
  NotebookPen,
  RotateCcw,
  Star,
  User,
} from "lucide-react";
import { LogMovieModal } from "@/components/movies/log-movie-modal";
import { MoviePosterCard } from "@/components/movies/movie-poster-card";
import { SpoilerReview } from "@/components/movies/spoiler-review";
import {
  StarRatingDisplay,
  StarRatingInput,
} from "@/components/movies/star-rating";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import {
  formatRuntime,
  moviesApi,
  tmdbImageUrl,
  type MovieDetailResult,
} from "@/lib/movies";
import { cn } from "@/lib/utils";

export default function MovieDetailPage() {
  const params = useParams<{ tmdbId: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const tmdbId = params?.tmdbId;

  const [data, setData] = useState<MovieDetailResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingState, setIsUpdatingState] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMovie = useCallback(
    async (silent = false) => {
      if (!tmdbId) return;
      if (!silent) {
        setIsLoading(true);
        setError(null);
      }
      try {
        const res = await moviesApi.detail(tmdbId);
        setData(res);
      } catch (err) {
        if (!silent) {
          if (err instanceof ApiError) {
            setError(err.message);
          } else {
            setError("Unable to load movie details.");
          }
        }
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [tmdbId],
  );

  useEffect(() => {
    loadMovie(false);
  }, [loadMovie]);

  async function handleStateUpdate(payload: {
    watched?: boolean;
    liked?: boolean;
    watchlisted?: boolean;
    rating?: number | null;
  }) {
    if (!session) {
      router.push("/login");
      return;
    }
    if (!data || isUpdatingState) return;

    setIsUpdatingState(true);
    try {
      const res = await moviesApi.updateState(data.movie.tmdbId, payload);
      setData((prev) =>
        prev
          ? {
              ...prev,
              viewerState: res.state,
              vynelStats: res.vynelStats,
            }
          : prev,
      );
    } catch {
      // Keep previous state on failure
    } finally {
      setIsUpdatingState(false);
    }
  }

  function handleOpenLogModal() {
    if (!session) {
      router.push("/login");
      return;
    }
    setLogModalOpen(true);
  }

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

  const {
    movie,
    directors,
    cast,
    recommendations,
    vynelStats,
    viewerState,
    recentReviews,
  } = data;
  const backdropUrl = tmdbImageUrl(movie.backdropPath, "w1280");
  const posterUrl = tmdbImageUrl(movie.posterPath, "w500");
  const runtimeLabel = formatRuntime(movie.runtime);

  const watched = viewerState?.watched ?? false;
  const liked = viewerState?.liked ?? false;
  const watchlisted = viewerState?.watchlisted ?? false;
  const rating = viewerState?.rating ?? null;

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
      <div className="relative z-10 mx-auto -mt-28 max-w-5xl space-y-10 px-4 sm:-mt-36 sm:px-6">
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

            {/* Ratings + Letterboxd Quick Actions */}
            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <Card className="bg-card/80">
                <CardContent className="flex h-full flex-col justify-between gap-4 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Vynel Rating
                      </p>
                      <div className="flex items-baseline gap-1.5">
                        <Star className="size-4 self-center fill-primary text-primary" />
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
                  </div>

                  <Separator />

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      Your rating
                    </span>
                    <StarRatingInput
                      value={rating}
                      onChange={(nextRating) =>
                        handleStateUpdate({ rating: nextRating })
                      }
                      disabled={isUpdatingState}
                      size="md"
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-card/80">
                <CardContent className="flex h-full flex-col justify-between gap-3 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant={watched ? "default" : "secondary"}
                      size="sm"
                      className={cn(
                        "flex-1",
                        watched &&
                          "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30",
                      )}
                      disabled={isUpdatingState}
                      onClick={() => handleStateUpdate({ watched: !watched })}
                    >
                      <Eye className="size-4" />
                      {watched ? "Watched" : "Watch"}
                    </Button>
                    <Button
                      variant={liked ? "default" : "secondary"}
                      size="sm"
                      className={cn(
                        "flex-1",
                        liked &&
                          "bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30",
                      )}
                      disabled={isUpdatingState}
                      onClick={() => handleStateUpdate({ liked: !liked })}
                    >
                      <Heart
                        className={cn("size-4", liked && "fill-current")}
                      />
                      {liked ? "Liked" : "Like"}
                    </Button>
                    <Button
                      variant={watchlisted ? "default" : "secondary"}
                      size="sm"
                      className={cn(
                        "flex-1",
                        watchlisted &&
                          "bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40 hover:bg-sky-500/30",
                      )}
                      disabled={isUpdatingState}
                      onClick={() =>
                        handleStateUpdate({ watchlisted: !watchlisted })
                      }
                    >
                      <Bookmark
                        className={cn("size-4", watchlisted && "fill-current")}
                      />
                      {watchlisted ? "Saved" : "Watchlist"}
                    </Button>
                  </div>

                  <Button
                    size="sm"
                    className="w-full"
                    onClick={handleOpenLogModal}
                  >
                    <NotebookPen className="size-4" />
                    {viewerState && viewerState.logCount > 0
                      ? `Log again (${viewerState.logCount} logged)`
                      : "Log or Review"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>

        {/* Recent Reviews */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-2xl tracking-tight">
              Recent Reviews
            </h2>
            <span className="text-xs text-muted-foreground">
              {vynelStats.logCount}{" "}
              {vynelStats.logCount === 1 ? "diary log" : "diary logs"}
            </span>
          </div>

          {recentReviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
              <p className="text-sm text-muted-foreground">
                No reviews yet. Be the first to log and review{" "}
                <span className="text-foreground font-medium">
                  {movie.title}
                </span>
                .
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentReviews.map((item) => {
                const profileHref = item.user.handle
                  ? `/u/${item.user.handle}`
                  : "#";
                return (
                  <Card key={item.id} className="bg-card/60">
                    <CardContent className="space-y-3 p-5">
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          href={profileHref}
                          className="flex items-center gap-2.5 hover:opacity-90"
                        >
                          <Avatar className="size-8">
                            {item.user.image && (
                              <AvatarImage
                                src={item.user.image}
                                alt={item.user.name}
                              />
                            )}
                            <AvatarFallback>
                              {item.user.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium leading-tight">
                              {item.user.name}
                            </p>
                            {item.user.handle && (
                              <p className="text-xs text-muted-foreground">
                                @{item.user.handle}
                              </p>
                            )}
                          </div>
                        </Link>

                        <div className="flex items-center gap-2.5 text-xs text-muted-foreground">
                          {item.isRewatch && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[11px]"
                              title="Rewatch"
                            >
                              <RotateCcw className="size-3" />
                              Rewatch
                            </span>
                          )}
                          <StarRatingDisplay rating={item.rating} />
                          <span>{item.watchedDate}</span>
                        </div>
                      </div>

                      <SpoilerReview
                        content={item.review}
                        hasSpoilers={item.hasSpoilers}
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Top Cast */}
        {cast.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-serif text-2xl tracking-tight">Top Cast</h2>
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

      <LogMovieModal
        open={logModalOpen}
        onOpenChange={setLogModalOpen}
        movie={{
          tmdbId: movie.tmdbId,
          title: movie.title,
          releaseYear: movie.releaseYear,
          posterPath: movie.posterPath,
        }}
        defaultRating={rating}
        defaultIsRewatch={watched}
        onSuccess={() => loadMovie(true)}
      />
    </div>
  );
}
