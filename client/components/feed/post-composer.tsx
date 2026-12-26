"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Film, ImagePlus, Loader2, Search, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { moviesApi, tmdbImageUrl, type MovieSummary } from "@/lib/movies";
import { postsApi, type FeedPost } from "@/lib/social";
import { cn } from "@/lib/utils";

interface PostComposerProps {
  placeholder?: string;
  submitLabel?: string;
  parentId?: string;
  quoteOfId?: string;
  onCreated?: (post: FeedPost) => void;
  compact?: boolean;
}

export function PostComposer({
  placeholder = "Share a film take, quote, or what you're watching...",
  submitLabel = "Post",
  parentId,
  quoteOfId,
  onCreated,
  compact = false,
}: PostComposerProps) {
  const { data: session } = useSession();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState("");
  const [files, setFiles] = useState<{ file: File; previewUrl: string }[]>([]);
  const [taggedMovie, setTaggedMovie] = useState<MovieSummary | null>(null);
  const [showMoviePicker, setShowMoviePicker] = useState(false);
  const [movieQuery, setMovieQuery] = useState("");
  const [movieResults, setMovieResults] = useState<MovieSummary[]>([]);
  const [isSearchingMovies, setIsSearchingMovies] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = movieQuery.trim();
    if (!showMoviePicker || !trimmed) {
      setMovieResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingMovies(true);
      try {
        const res = await moviesApi.search(trimmed, 1);
        setMovieResults(res.results.slice(0, 5));
      } catch {
        setMovieResults([]);
      } finally {
        setIsSearchingMovies(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [movieQuery, showMoviePicker]);

  function handleAddFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    if (picked.length === 0) return;

    const remaining = 4 - files.length;
    const toAdd = picked.slice(0, remaining).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setFiles((prev) => [...prev, ...toAdd]);
    e.target.value = "";
  }

  function removeFile(index: number) {
    setFiles((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed && files.length === 0 && !quoteOfId) return;

    setError(null);
    setIsSubmitting(true);

    try {
      let imageUrls: string[] = [];
      if (files.length > 0) {
        const uploaded = await postsApi.uploadImages(files.map((f) => f.file));
        imageUrls = uploaded.attachments.map((a) => a.url);
      }

      const res = await postsApi.create({
        content: trimmed,
        imageUrls,
        tmdbId: taggedMovie?.tmdbId ?? null,
        parentId: parentId ?? null,
        quoteOfId: quoteOfId ?? null,
      });

      setContent("");
      for (const f of files) URL.revokeObjectURL(f.previewUrl);
      setFiles([]);
      setTaggedMovie(null);
      setShowMoviePicker(false);
      setMovieQuery("");
      onCreated?.(res.post);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to publish post. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!session?.user) return null;

  const canSubmit =
    !isSubmitting &&
    (content.trim().length > 0 || files.length > 0 || Boolean(quoteOfId));
  const remainingChars = 500 - content.length;

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        "flex gap-3",
        compact ? "py-3" : "border-b border-border p-4",
      )}
    >
      <Avatar className="size-10 shrink-0">
        {session.user.image && (
          <AvatarImage src={session.user.image} alt={session.user.name} />
        )}
        <AvatarFallback>
          {session.user.name.slice(0, 2).toUpperCase()}
        </AvatarFallback>
      </Avatar>

      <div className="min-w-0 flex-1 space-y-3">
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={placeholder}
          maxLength={500}
          rows={compact ? 2 : 3}
          className="w-full resize-none bg-transparent text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none sm:text-base"
        />

        {error && (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        )}

        {/* Tagged movie chip */}
        {taggedMovie && (
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs text-primary">
            <Film className="size-3.5" />
            <span className="max-w-[220px] truncate font-medium">
              {taggedMovie.title}
              {taggedMovie.releaseYear ? ` (${taggedMovie.releaseYear})` : ""}
            </span>
            <button
              type="button"
              onClick={() => setTaggedMovie(null)}
              aria-label="Remove tagged film"
              className="rounded-full p-0.5 hover:bg-primary/20 cursor-pointer"
            >
              <X className="size-3" />
            </button>
          </div>
        )}

        {/* Image previews */}
        {files.length > 0 && (
          <div
            className={cn(
              "grid gap-2",
              files.length === 1 ? "grid-cols-1" : "grid-cols-2",
            )}
          >
            {files.map((item, index) => (
              <div
                key={item.previewUrl}
                className="relative aspect-video overflow-hidden rounded-lg border border-border bg-secondary"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.previewUrl}
                  alt={`Attachment ${index + 1}`}
                  className="size-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  aria-label="Remove image"
                  className="absolute right-1.5 top-1.5 rounded-full bg-background/85 p-1 text-foreground hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Movie tag search popover */}
        {showMoviePicker && (
          <div className="space-y-2 rounded-lg border border-border bg-card p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={movieQuery}
                onChange={(e) => setMovieQuery(e.target.value)}
                placeholder="Search a movie to tag..."
                className="h-8 pl-8 text-xs"
              />
            </div>
            {isSearchingMovies && (
              <p className="text-xs text-muted-foreground">Searching...</p>
            )}
            {!isSearchingMovies && movieResults.length > 0 && (
              <div className="divide-y divide-border rounded-md border border-border bg-background/60">
                {movieResults.map((movie) => {
                  const poster = tmdbImageUrl(movie.posterPath, "w185");
                  return (
                    <button
                      key={movie.tmdbId}
                      type="button"
                      onClick={() => {
                        setTaggedMovie(movie);
                        setShowMoviePicker(false);
                        setMovieQuery("");
                      }}
                      className="flex w-full items-center gap-2.5 p-2 text-left transition-colors hover:bg-secondary/60 cursor-pointer"
                    >
                      <div className="relative aspect-[2/3] w-7 shrink-0 overflow-hidden rounded bg-secondary">
                        {poster && (
                          <Image
                            src={poster}
                            alt={movie.title}
                            fill
                            sizes="28px"
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">
                          {movie.title}
                        </p>
                        {movie.releaseYear && (
                          <p className="text-[11px] text-muted-foreground">
                            {movie.releaseYear}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              className="hidden"
              onChange={handleAddFiles}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={files.length >= 4}
              onClick={() => fileInputRef.current?.click()}
              title="Add images (up to 4)"
              aria-label="Add images"
            >
              <ImagePlus className="size-4 text-muted-foreground" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowMoviePicker((prev) => !prev)}
              title="Tag a movie"
              aria-label="Tag a movie"
              className={cn(showMoviePicker && "bg-secondary text-primary")}
            >
              <Film className="size-4 text-muted-foreground" />
            </Button>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={cn(
                "text-xs tabular-nums",
                remainingChars < 50
                  ? "text-amber-400"
                  : "text-muted-foreground",
              )}
            >
              {remainingChars}
            </span>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {isSubmitting && <Loader2 className="animate-spin" />}
              {submitLabel}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
