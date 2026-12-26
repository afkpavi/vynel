"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Film,
  Heart,
  MessageCircle,
  Quote,
  Repeat2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { SpoilerReview } from "@/components/movies/spoiler-review";
import { StarRatingDisplay } from "@/components/movies/star-rating";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useSession } from "@/lib/auth-client";
import { tmdbImageUrl } from "@/lib/movies";
import {
  formatRelativeTime,
  postsApi,
  type EmbeddedFeedPost,
  type FeedPost,
} from "@/lib/social";
import { cn } from "@/lib/utils";

interface PostCardProps {
  post: FeedPost;
  onQuote?: (target: EmbeddedFeedPost) => void;
  onDeleted?: (postId: string) => void;
  isFocused?: boolean;
}

export function PostCard({
  post,
  onQuote,
  onDeleted,
  isFocused = false,
}: PostCardProps) {
  const router = useRouter();
  const { data: session } = useSession();

  // If this is a pure REPOST, display the reposted target with a header banner
  const isPureRepost = post.type === "REPOST" && post.repostOf !== null;
  const displayPost: EmbeddedFeedPost = isPureRepost ? post.repostOf! : post;

  const [liked, setLiked] = useState(displayPost.viewer.liked);
  const [likeCount, setLikeCount] = useState(displayPost.counts.likes);
  const [reposted, setReposted] = useState(displayPost.viewer.reposted);
  const [repostCount, setRepostCount] = useState(displayPost.counts.reposts);
  const [bookmarked, setBookmarked] = useState(displayPost.viewer.bookmarked);
  const [isDeleting, setIsDeleting] = useState(false);

  const isAuthor = session?.user?.id === post.author.id;
  const authorHref = displayPost.author.handle
    ? `/u/${displayPost.author.handle}`
    : "#";

  async function handleLike(e: React.MouseEvent) {
    e.stopPropagation();
    if (!session) {
      router.push("/login");
      return;
    }
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!prevLiked);
    setLikeCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);
    try {
      const res = await postsApi.toggleLike(displayPost.id);
      setLiked(res.liked);
      setLikeCount(res.likeCount);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
    }
  }

  async function handleRepost(e: React.MouseEvent) {
    e.stopPropagation();
    if (!session) {
      router.push("/login");
      return;
    }
    const prevReposted = reposted;
    const prevCount = repostCount;
    setReposted(!prevReposted);
    setRepostCount(prevReposted ? Math.max(0, prevCount - 1) : prevCount + 1);
    try {
      const res = await postsApi.toggleRepost(displayPost.id);
      setReposted(res.reposted);
      setRepostCount(res.repostCount);
    } catch {
      setReposted(prevReposted);
      setRepostCount(prevCount);
    }
  }

  async function handleBookmark(e: React.MouseEvent) {
    e.stopPropagation();
    if (!session) {
      router.push("/login");
      return;
    }
    const prev = bookmarked;
    setBookmarked(!prev);
    try {
      const res = await postsApi.toggleBookmark(displayPost.id);
      setBookmarked(res.bookmarked);
    } catch {
      setBookmarked(prev);
    }
  }

  async function handleDelete(e: React.MouseEvent) {
    e.stopPropagation();
    if (isDeleting) return;
    setIsDeleting(true);
    try {
      await postsApi.remove(post.id);
      onDeleted?.(post.id);
    } catch {
      setIsDeleting(false);
    }
  }

  const quotedPost =
    !isPureRepost && post.type === "QUOTE" ? post.repostOf : null;

  return (
    <article
      className={cn(
        "border-b border-border px-4 py-4 transition-colors",
        !isFocused && "hover:bg-card/40",
        isFocused && "bg-card/50",
      )}
    >
      {/* Pure repost attribution */}
      {isPureRepost && (
        <div className="mb-2 flex items-center gap-2 pl-9 text-xs font-medium text-muted-foreground">
          <Repeat2 className="size-3.5 text-emerald-400" />
          <Link
            href={post.author.handle ? `/u/${post.author.handle}` : "#"}
            className="hover:underline"
          >
            {post.author.name} reposted
          </Link>
        </div>
      )}

      <div className="flex gap-3">
        <Link href={authorHref} className="shrink-0">
          <Avatar className="size-10">
            {displayPost.author.image && (
              <AvatarImage
                src={displayPost.author.image}
                alt={displayPost.author.name}
              />
            )}
            <AvatarFallback>
              {displayPost.author.name.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </Link>

        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Header line */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-1.5 text-sm">
              <Link
                href={authorHref}
                className="font-semibold text-foreground hover:underline"
              >
                {displayPost.author.name}
              </Link>
              {displayPost.author.handle && (
                <Link
                  href={authorHref}
                  className="text-muted-foreground hover:underline"
                >
                  @{displayPost.author.handle}
                </Link>
              )}
              <span className="text-muted-foreground">·</span>
              <Link
                href={`/post/${displayPost.id}`}
                className="text-muted-foreground hover:underline"
              >
                {formatRelativeTime(displayPost.createdAt)}
              </Link>
            </div>

            {isAuthor && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                aria-label="Delete post"
                className="rounded p-1 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive cursor-pointer"
              >
                <Trash2 className="size-3.5" />
              </button>
            )}
          </div>

          {/* Reply indicator */}
          {displayPost.type === "REPLY" && displayPost.parentAuthorHandle && (
            <p className="text-xs text-muted-foreground">
              Replying to{" "}
              <Link
                href={`/u/${displayPost.parentAuthorHandle}`}
                className="text-primary hover:underline"
              >
                @{displayPost.parentAuthorHandle}
              </Link>
            </p>
          )}

          {/* Body: LOG card vs standard POST / QUOTE / REPLY */}
          {displayPost.type === "LOG" && displayPost.media ? (
            <div className="space-y-3 rounded-xl border border-border bg-card/70 p-3.5">
              <div className="flex gap-3.5">
                <Link
                  href={`/movies/${displayPost.media.tmdbId}`}
                  className="relative aspect-[2/3] w-16 shrink-0 overflow-hidden rounded-md border border-border bg-secondary"
                >
                  {tmdbImageUrl(displayPost.media.posterPath, "w185") ? (
                    <Image
                      src={tmdbImageUrl(displayPost.media.posterPath, "w185")!}
                      alt={displayPost.media.title}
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

                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wider text-primary">
                    {displayPost.diaryLog?.isRewatch
                      ? "Rewatched"
                      : "Logged film"}
                  </p>
                  <div className="flex flex-wrap items-baseline gap-2">
                    <Link
                      href={`/movies/${displayPost.media.tmdbId}`}
                      className="font-serif text-xl leading-tight hover:text-primary"
                    >
                      {displayPost.media.title}
                    </Link>
                    {displayPost.media.releaseYear && (
                      <span className="text-xs text-muted-foreground">
                        {displayPost.media.releaseYear}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5 text-xs text-muted-foreground">
                    {displayPost.diaryLog && (
                      <>
                        <StarRatingDisplay
                          rating={displayPost.diaryLog.rating}
                        />
                        {displayPost.diaryLog.isRewatch && (
                          <span className="inline-flex items-center gap-1">
                            <RotateCcw className="size-3" />
                            Rewatch
                          </span>
                        )}
                        <span>{displayPost.diaryLog.watchedDate}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {displayPost.diaryLog?.review && (
                <SpoilerReview
                  content={displayPost.diaryLog.review}
                  hasSpoilers={displayPost.diaryLog.hasSpoilers}
                />
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {displayPost.content && (
                <Link href={`/post/${displayPost.id}`} className="block">
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground/95 sm:text-[15px]">
                    {displayPost.content}
                  </p>
                </Link>
              )}

              {/* Tagged movie pill */}
              {displayPost.media && (
                <Link
                  href={`/movies/${displayPost.media.tmdbId}`}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/70 px-3 py-1 text-xs font-medium text-secondary-foreground transition-colors hover:border-primary/50 hover:text-primary"
                >
                  <Film className="size-3.5 text-primary" />
                  <span>
                    {displayPost.media.title}
                    {displayPost.media.releaseYear
                      ? ` (${displayPost.media.releaseYear})`
                      : ""}
                  </span>
                </Link>
              )}

              {/* Image attachments */}
              {displayPost.attachments.length > 0 && (
                <div
                  className={cn(
                    "grid gap-1.5 overflow-hidden rounded-xl border border-border",
                    displayPost.attachments.length === 1
                      ? "grid-cols-1"
                      : "grid-cols-2",
                  )}
                >
                  {displayPost.attachments.map((att) => (
                    <div
                      key={att.id}
                      className={cn(
                        "relative bg-secondary",
                        displayPost.attachments.length === 1
                          ? "aspect-video max-h-96"
                          : "aspect-[4/3]",
                      )}
                    >
                      <Image
                        src={att.url}
                        alt="Post attachment"
                        fill
                        sizes="(max-width: 640px) 100vw, 560px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Embedded Quoted Post */}
              {quotedPost && (
                <Link
                  href={`/post/${quotedPost.id}`}
                  className="block rounded-xl border border-border bg-card/80 p-3.5 transition-colors hover:border-primary/40"
                >
                  <div className="mb-1.5 flex items-center gap-2 text-xs">
                    <Avatar className="size-5">
                      {quotedPost.author.image && (
                        <AvatarImage
                          src={quotedPost.author.image}
                          alt={quotedPost.author.name}
                        />
                      )}
                      <AvatarFallback className="text-[9px]">
                        {quotedPost.author.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="font-semibold text-foreground">
                      {quotedPost.author.name}
                    </span>
                    {quotedPost.author.handle && (
                      <span className="text-muted-foreground">
                        @{quotedPost.author.handle}
                      </span>
                    )}
                  </div>
                  {quotedPost.type === "LOG" && quotedPost.media ? (
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-foreground">
                          {quotedPost.media.title}
                        </span>
                        <StarRatingDisplay
                          rating={quotedPost.diaryLog?.rating ?? null}
                        />
                      </div>
                      {quotedPost.diaryLog?.review && (
                        <p className="line-clamp-3 text-muted-foreground">
                          {quotedPost.diaryLog.hasSpoilers
                            ? "Contains spoilers — click to view review"
                            : quotedPost.diaryLog.review}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                      {quotedPost.content}
                    </p>
                  )}
                </Link>
              )}
            </div>
          )}

          {/* Action Bar */}
          <div className="flex items-center justify-between pt-1 text-muted-foreground">
            <div className="flex items-center gap-5">
              <Link
                href={`/post/${displayPost.id}`}
                className="inline-flex items-center gap-1.5 text-xs transition-colors hover:text-sky-400"
                title="Reply"
              >
                <MessageCircle className="size-4" />
                <span>{displayPost.counts.replies || ""}</span>
              </Link>

              <button
                type="button"
                onClick={handleRepost}
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs transition-colors hover:text-emerald-400 cursor-pointer",
                  reposted && "text-emerald-400",
                )}
                title={reposted ? "Undo repost" : "Repost"}
              >
                <Repeat2 className="size-4" />
                <span>{repostCount || ""}</span>
              </button>

              {onQuote && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!session) {
                      router.push("/login");
                      return;
                    }
                    onQuote(displayPost);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs transition-colors hover:text-primary cursor-pointer"
                  title="Quote post"
                >
                  <Quote className="size-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={handleLike}
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs transition-colors hover:text-rose-400 cursor-pointer",
                  liked && "text-rose-400",
                )}
                title={liked ? "Unlike" : "Like"}
              >
                <Heart className={cn("size-4", liked && "fill-current")} />
                <span>{likeCount || ""}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleBookmark}
              className={cn(
                "inline-flex items-center text-xs transition-colors hover:text-primary cursor-pointer",
                bookmarked && "text-primary",
              )}
              title={bookmarked ? "Remove bookmark" : "Bookmark"}
              aria-label={bookmarked ? "Remove bookmark" : "Bookmark"}
            >
              <Bookmark className={cn("size-4", bookmarked && "fill-current")} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
