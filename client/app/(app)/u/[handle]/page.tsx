"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  Calendar,
  Film,
  Heart,
  Mail,
  MessageSquare,
  NotebookPen,
  Pencil,
  RotateCcw,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { QuotePostModal } from "@/components/feed/quote-post-modal";
import { MoviePosterCard } from "@/components/movies/movie-poster-card";
import { SpoilerReview } from "@/components/movies/spoiler-review";
import { StarRatingDisplay } from "@/components/movies/star-rating";
import { FavoriteFilmsModal } from "@/components/profile/favorite-films-modal";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import {
  logsApi,
  tmdbImageUrl,
  usersApi,
  type DiaryEntryItem,
  type MovieSummary,
  type PublicUserProfile,
} from "@/lib/movies";
import { messagesApi } from "@/lib/realtime";
import {
  feedApi,
  type EmbeddedFeedPost,
  type FeedPost,
} from "@/lib/social";
import { cn } from "@/lib/utils";

type ProfileTab =
  | "posts"
  | "diary"
  | "reviews"
  | "films"
  | "watchlist"
  | "likes";

const MONTH_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function formatMonthHeading(dateStr: string) {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  return MONTH_FORMATTER.format(date);
}

function getDayNumber(dateStr: string) {
  return dateStr.slice(8, 10);
}

export default function UserProfilePage() {
  const params = useParams<{ handle: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const handle = params?.handle;

  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);

  const [userPosts, setUserPosts] = useState<FeedPost[]>([]);
  const [quoteTarget, setQuoteTarget] = useState<EmbeddedFeedPost | null>(null);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntryItem[]>([]);
  const [reviews, setReviews] = useState<(DiaryEntryItem & { review: string })[]>(
    [],
  );
  const [films, setFilms] = useState<
    {
      watched: boolean;
      liked: boolean;
      rating: number | null;
      movie: MovieSummary;
    }[]
  >([]);
  const [watchlist, setWatchlist] = useState<{ movie: MovieSummary }[]>([]);
  const [likes, setLikes] = useState<
    { rating: number | null; movie: MovieSummary }[]
  >([]);
  const [isTabLoading, setIsTabLoading] = useState(false);

  const [favModalOpen, setFavModalOpen] = useState(false);
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!handle) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await usersApi.profile(handle);
      setProfile(res.profile);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not load user profile.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [handle]);

  const loadTabData = useCallback(async () => {
    if (!handle || !profile) return;
    setIsTabLoading(true);
    try {
      if (activeTab === "posts") {
        const res = await feedApi.userPosts(handle);
        setUserPosts(res.items);
      } else if (activeTab === "diary") {
        const res = await usersApi.diary(handle);
        setDiaryEntries(res.entries);
      } else if (activeTab === "reviews") {
        const res = await usersApi.reviews(handle);
        setReviews(res.reviews);
      } else if (activeTab === "films") {
        const res = await usersApi.films(handle);
        setFilms(res.films);
      } else if (activeTab === "watchlist") {
        const res = await usersApi.watchlist(handle);
        setWatchlist(res.films);
      } else if (activeTab === "likes") {
        const res = await usersApi.likes(handle);
        setLikes(res.films);
      }
    } catch {
      // Keep existing tab state
    } finally {
      setIsTabLoading(false);
    }
  }, [activeTab, handle, profile]);

  async function handleStartDm() {
    if (!session) {
      router.push("/login");
      return;
    }
    if (!profile) return;
    try {
      const res = await messagesApi.createConversation({
        memberIds: [profile.id],
        isGroup: false,
      });
      router.push(`/messages?c=${encodeURIComponent(res.conversation.id)}`);
    } catch {
      // Ignore error
    }
  }

  async function handleToggleFollow() {
    if (!session) {
      router.push("/login");
      return;
    }
    if (!handle || !profile || isTogglingFollow) return;
    setIsTogglingFollow(true);
    try {
      const res = await feedApi.toggleFollow(handle);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              isFollowing: res.following,
              stats: { ...prev.stats, followerCount: res.followerCount },
            }
          : prev,
      );
    } finally {
      setIsTogglingFollow(false);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    loadTabData();
  }, [loadTabData]);

  async function handleDeleteLog(logId: string) {
    setDeletingLogId(logId);
    try {
      await logsApi.remove(logId);
      setDiaryEntries((prev) => prev.filter((e) => e.id !== logId));
      setReviews((prev) => prev.filter((r) => r.id !== logId));
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              stats: {
                ...prev.stats,
                diaryCount: Math.max(0, prev.stats.diaryCount - 1),
              },
            }
          : prev,
      );
    } catch {
      // Ignore error
    } finally {
      setDeletingLogId(null);
    }
  }

  const diaryByMonth = useMemo(() => {
    const groups = new Map<string, DiaryEntryItem[]>();
    for (const entry of diaryEntries) {
      const key = entry.watchedDate.slice(0, 7); // YYYY-MM
      const list = groups.get(key) ?? [];
      list.push(entry);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [diaryEntries]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        <Skeleton className="h-40 w-full rounded-xl" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
        <div className="grid grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[2/3] rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <AlertCircle className="mx-auto mb-3 size-9 text-destructive" />
        <h1 className="font-serif text-3xl">Profile not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error ?? "This user doesn't exist."}
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link href="/discover">Explore films</Link>
        </Button>
      </div>
    );
  }

  const tabs: { id: ProfileTab; label: string; count?: number }[] = [
    { id: "posts", label: "Posts" },
    { id: "diary", label: "Diary", count: profile.stats.diaryCount },
    { id: "reviews", label: "Reviews", count: profile.stats.reviewCount },
    { id: "films", label: "Films", count: profile.stats.watchedCount },
    { id: "watchlist", label: "Watchlist", count: profile.stats.watchlistCount },
    { id: "likes", label: "Likes", count: profile.stats.likedCount },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:px-6 lg:py-8">
      {/* Banner + Header */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="relative h-36 w-full bg-gradient-to-r from-secondary via-card to-primary/15 sm:h-44">
          {profile.bannerUrl && (
            <Image
              src={profile.bannerUrl}
              alt={`${profile.name} banner`}
              fill
              className="object-cover"
            />
          )}
        </div>

        <div className="px-6 pb-6">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <Avatar className="size-24 border-4 border-card shadow-lg">
              {profile.image && (
                <AvatarImage src={profile.image} alt={profile.name} />
              )}
              <AvatarFallback className="text-2xl">
                {profile.name.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-center">
              <div>
                <p className="text-lg font-semibold leading-tight">
                  {profile.stats.followerCount}
                </p>
                <p className="text-xs text-muted-foreground">Followers</p>
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">
                  {profile.stats.followingCount}
                </p>
                <p className="text-xs text-muted-foreground">Following</p>
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">
                  {profile.stats.watchedCount}
                </p>
                <p className="text-xs text-muted-foreground">Films</p>
              </div>
              <div>
                <p className="text-lg font-semibold leading-tight">
                  {profile.stats.diaryCount}
                </p>
                <p className="text-xs text-muted-foreground">Diary</p>
              </div>

              {!profile.isOwnProfile && (
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleStartDm}
                    title={`Message @${profile.handle}`}
                  >
                    <Mail className="size-4" />
                    Message
                  </Button>
                  <Button
                    size="sm"
                    variant={profile.isFollowing ? "secondary" : "default"}
                    disabled={isTogglingFollow}
                    onClick={handleToggleFollow}
                  >
                    {profile.isFollowing ? (
                      <>
                        <UserCheck className="size-4" />
                        Following
                      </>
                    ) : (
                      <>
                        <UserPlus className="size-4" />
                        Follow
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-1.5">
            <h1 className="font-serif text-3xl tracking-tight">
              {profile.name}
            </h1>
            {profile.handle && (
              <p className="text-sm text-muted-foreground">@{profile.handle}</p>
            )}
            {profile.bio && (
              <p className="max-w-xl pt-1 text-sm leading-relaxed text-foreground/90">
                {profile.bio}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Favorite Four */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Favorite Films
          </h2>
          {profile.isOwnProfile && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFavModalOpen(true)}
            >
              <Pencil className="size-3.5" />
              Edit favorites
            </Button>
          )}
        </div>

        {profile.favorites.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {profile.favorites.map((fav) => (
              <MoviePosterCard key={fav.movie.tmdbId} movie={fav.movie} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-border bg-card/40 p-6 text-center text-sm text-muted-foreground">
            {profile.isOwnProfile ? (
              <div className="space-y-2">
                <p>Pin your Favorite 4 films to showcase your taste.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setFavModalOpen(true)}
                >
                  Pick favorite films
                </Button>
              </div>
            ) : (
              "No favorite films pinned yet."
            )}
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="space-y-6">
        <div className="flex gap-1 overflow-x-auto border-b border-border">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-medium transition-colors cursor-pointer",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] text-muted-foreground">
                    {tab.count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary" />
                )}
              </button>
            );
          })}
        </div>

        {isTabLoading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        ) : activeTab === "posts" ? (
          userPosts.length === 0 ? (
            <EmptyTabState
              icon={MessageSquare}
              title="No posts yet"
              description="Posts, film logs, reposts, and quotes from this user will appear here."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card/30">
              {userPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  onQuote={setQuoteTarget}
                  onDeleted={(id) =>
                    setUserPosts((prev) => prev.filter((p) => p.id !== id))
                  }
                />
              ))}
            </div>
          )
        ) : activeTab === "diary" ? (
          diaryEntries.length === 0 ? (
            <EmptyTabState
              icon={Calendar}
              title="No diary logs yet"
              description="Logged watches with dates, ratings, and reviews will appear here grouped by month."
            />
          ) : (
            <div className="space-y-6">
              {diaryByMonth.map(([monthKey, entries]) => (
                <div key={monthKey} className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-primary">
                    {formatMonthHeading(entries[0].watchedDate)}
                  </h3>
                  <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card/60">
                    {entries.map((entry) => {
                      const posterUrl = tmdbImageUrl(
                        entry.movie.posterPath,
                        "w185",
                      );
                      return (
                        <div
                          key={entry.id}
                          className="flex items-start gap-4 p-4"
                        >
                          <div className="flex w-10 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-background/60 py-1.5 text-center">
                            <span className="text-lg font-semibold leading-none">
                              {getDayNumber(entry.watchedDate)}
                            </span>
                          </div>

                          <Link
                            href={`/movies/${entry.movie.tmdbId}`}
                            className="relative aspect-[2/3] w-11 shrink-0 overflow-hidden rounded border border-border bg-secondary"
                          >
                            {posterUrl ? (
                              <Image
                                src={posterUrl}
                                alt={entry.movie.title}
                                fill
                                sizes="44px"
                                className="object-cover"
                              />
                            ) : (
                              <div className="flex size-full items-center justify-center text-muted-foreground">
                                <Film className="size-4" />
                              </div>
                            )}
                          </Link>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <Link
                                  href={`/movies/${entry.movie.tmdbId}`}
                                  className="font-medium text-foreground hover:text-primary"
                                >
                                  {entry.movie.title}
                                </Link>
                                {entry.movie.releaseYear && (
                                  <span className="text-xs text-muted-foreground">
                                    {entry.movie.releaseYear}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2.5">
                                {entry.isRewatch && (
                                  <span
                                    title="Rewatch"
                                    className="inline-flex items-center gap-1 text-xs text-muted-foreground"
                                  >
                                    <RotateCcw className="size-3.5" />
                                  </span>
                                )}
                                <StarRatingDisplay rating={entry.rating} />
                                {profile.isOwnProfile && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLog(entry.id)}
                                    disabled={deletingLogId === entry.id}
                                    aria-label="Delete log"
                                    className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive cursor-pointer"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>

                            {entry.review && (
                              <SpoilerReview
                                content={entry.review}
                                hasSpoilers={entry.hasSpoilers}
                                className="pt-1"
                              />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "reviews" ? (
          reviews.length === 0 ? (
            <EmptyTabState
              icon={NotebookPen}
              title="No reviews yet"
              description="Written film reviews will appear here."
            />
          ) : (
            <div className="space-y-4">
              {reviews.map((item) => {
                const posterUrl = tmdbImageUrl(item.movie.posterPath, "w185");
                return (
                  <Card key={item.id} className="bg-card/60">
                    <CardContent className="flex gap-4 p-5">
                      <Link
                        href={`/movies/${item.movie.tmdbId}`}
                        className="relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-md border border-border bg-secondary"
                      >
                        {posterUrl ? (
                          <Image
                            src={posterUrl}
                            alt={item.movie.title}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <Film className="size-5" />
                          </div>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <Link
                              href={`/movies/${item.movie.tmdbId}`}
                              className="font-serif text-xl hover:text-primary"
                            >
                              {item.movie.title}
                            </Link>
                            {item.movie.releaseYear && (
                              <span className="text-xs text-muted-foreground">
                                {item.movie.releaseYear}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <StarRatingDisplay rating={item.rating} />
                            <span>{item.watchedDate}</span>
                          </div>
                        </div>
                        <SpoilerReview
                          content={item.review}
                          hasSpoilers={item.hasSpoilers}
                        />
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )
        ) : activeTab === "films" ? (
          films.length === 0 ? (
            <EmptyTabState
              icon={Film}
              title="No films watched yet"
              description="Films marked as watched or logged will appear here."
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
              {films.map((item) => (
                <div key={item.movie.tmdbId} className="space-y-1.5">
                  <MoviePosterCard movie={item.movie} />
                  <div className="flex items-center gap-1.5 px-0.5">
                    <StarRatingDisplay rating={item.rating} size="sm" />
                    {item.liked && (
                      <Heart className="size-3 fill-rose-400 text-rose-400" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeTab === "watchlist" ? (
          watchlist.length === 0 ? (
            <EmptyTabState
              icon={Bookmark}
              title="Watchlist is empty"
              description="Films saved to watch later will appear here."
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
              {watchlist.map((item) => (
                <MoviePosterCard key={item.movie.tmdbId} movie={item.movie} />
              ))}
            </div>
          )
        ) : likes.length === 0 ? (
          <EmptyTabState
            icon={Heart}
            title="No liked films yet"
            description="Films hearted by this user will appear here."
          />
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 md:grid-cols-5">
            {likes.map((item) => (
              <MoviePosterCard key={item.movie.tmdbId} movie={item.movie} />
            ))}
          </div>
        )}
      </div>

      {profile.isOwnProfile && (
        <FavoriteFilmsModal
          open={favModalOpen}
          onOpenChange={setFavModalOpen}
          initialFavorites={profile.favorites}
          onSaved={(favorites) =>
            setProfile((prev) => (prev ? { ...prev, favorites } : prev))
          }
        />
      )}

      <QuotePostModal
        target={quoteTarget}
        onOpenChange={(open) => {
          if (!open) setQuoteTarget(null);
        }}
      />
    </div>
  );
}

function EmptyTabState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof Film;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/40 p-10 text-center">
      <Icon className="mx-auto mb-3 size-7 text-muted-foreground" />
      <p className="text-sm font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
