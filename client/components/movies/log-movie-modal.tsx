"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Calendar, EyeOff, Film, Loader2, RotateCcw } from "lucide-react";
import { SpoilerReview } from "@/components/movies/spoiler-review";
import { StarRatingInput } from "@/components/movies/star-rating";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { logsApi, tmdbImageUrl } from "@/lib/movies";
import { cn } from "@/lib/utils";

interface LogMovieModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  movie: {
    tmdbId: number;
    title: string;
    releaseYear: number | null;
    posterPath: string | null;
  };
  defaultRating?: number | null;
  defaultIsRewatch?: boolean;
  onSuccess?: () => void;
}

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function LogMovieModal({
  open,
  onOpenChange,
  movie,
  defaultRating = null,
  defaultIsRewatch = false,
  onSuccess,
}: LogMovieModalProps) {
  const [watchedDate, setWatchedDate] = useState(getTodayDateString());
  const [isRewatch, setIsRewatch] = useState(defaultIsRewatch);
  const [rating, setRating] = useState<number | null>(defaultRating);
  const [review, setReview] = useState("");
  const [hasSpoilers, setHasSpoilers] = useState(false);
  const [reviewMode, setReviewMode] = useState<"write" | "preview">("write");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setWatchedDate(getTodayDateString());
      setIsRewatch(defaultIsRewatch);
      setRating(defaultRating);
      setReview("");
      setHasSpoilers(false);
      setReviewMode("write");
      setError(null);
    }
  }, [defaultIsRewatch, defaultRating, open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      await logsApi.create({
        tmdbId: movie.tmdbId,
        watchedDate,
        isRewatch,
        rating,
        review: review.trim() ? review.trim() : null,
        hasSpoilers: review.trim() ? hasSpoilers : false,
      });

      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to save your diary log.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const posterUrl = tmdbImageUrl(movie.posterPath, "w185");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">
            Log or Review
          </DialogTitle>
          <DialogDescription>
            Add this film to your diary and share your thoughts on Vynel.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          {/* Film preview row */}
          <div className="flex items-center gap-3.5 rounded-lg border border-border bg-background/50 p-3">
            <div className="relative aspect-[2/3] w-12 shrink-0 overflow-hidden rounded-md border border-border bg-secondary">
              {posterUrl ? (
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  sizes="48px"
                  className="object-cover"
                />
              ) : (
                <div className="flex size-full items-center justify-center text-muted-foreground">
                  <Film className="size-4" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {movie.title}
              </p>
              {movie.releaseYear && (
                <p className="text-xs text-muted-foreground">
                  {movie.releaseYear}
                </p>
              )}
            </div>
          </div>

          {/* Date + Rewatch */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="watched-date" className="inline-flex items-center gap-1.5">
                <Calendar className="size-3.5 text-muted-foreground" />
                Watched on
              </Label>
              <Input
                id="watched-date"
                type="date"
                value={watchedDate}
                max={getTodayDateString()}
                onChange={(e) => setWatchedDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label>Rating</Label>
              <div className="flex h-10 items-center justify-between rounded-md border border-input bg-background/60 px-3">
                <StarRatingInput
                  value={rating}
                  onChange={setRating}
                  size="md"
                />
                <span className="text-xs font-medium text-muted-foreground">
                  {rating !== null ? `${rating.toFixed(1)} / 5` : "Unrated"}
                </span>
              </div>
            </div>
          </div>

          {/* Rewatch toggle */}
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={isRewatch}
              onChange={(e) => setIsRewatch(e.target.checked)}
              className="size-4 rounded border-border bg-background accent-primary"
            />
            <RotateCcw className="size-3.5 text-muted-foreground" />
            <span>I&apos;ve watched this film before (rewatch)</span>
          </label>

          {/* Review Markdown Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="review-text">Review (Markdown supported)</Label>
              <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-xs">
                {(["write", "preview"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setReviewMode(tab)}
                    className={cn(
                      "rounded px-2.5 py-1 font-medium capitalize transition-colors cursor-pointer",
                      reviewMode === tab
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {reviewMode === "write" ? (
              <Textarea
                id="review-text"
                rows={5}
                maxLength={10000}
                placeholder="Write a review... Supports **bold**, *italics*, > quotes, and lists."
                value={review}
                onChange={(e) => setReview(e.target.value)}
                className="min-h-[130px] resize-y"
              />
            ) : (
              <div className="min-h-[130px] rounded-md border border-input bg-background/40 p-3">
                {review.trim() ? (
                  <SpoilerReview content={review} hasSpoilers={false} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Nothing to preview yet.
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <label className="flex cursor-pointer items-center gap-2 text-foreground">
                <input
                  type="checkbox"
                  checked={hasSpoilers}
                  disabled={!review.trim()}
                  onChange={(e) => setHasSpoilers(e.target.checked)}
                  className="size-3.5 rounded border-border bg-background accent-primary disabled:opacity-40"
                />
                <EyeOff className="size-3.5 text-muted-foreground" />
                <span className={!review.trim() ? "opacity-50" : ""}>
                  Contains spoilers (blur by default)
                </span>
              </label>
              <span>{review.length.toLocaleString()} / 10,000</span>
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              Save to Diary
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
