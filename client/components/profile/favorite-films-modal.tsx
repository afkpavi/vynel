"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Film, Loader2, Plus, Search, Trash2 } from "lucide-react";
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
import { ApiError } from "@/lib/api";
import {
  moviesApi,
  tmdbImageUrl,
  usersApi,
  type MovieSummary,
  type PublicUserProfile,
} from "@/lib/movies";

interface FavoriteFilmsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFavorites: PublicUserProfile["favorites"];
  onSaved: (favorites: PublicUserProfile["favorites"]) => void;
}

export function FavoriteFilmsModal({
  open,
  onOpenChange,
  initialFavorites,
  onSaved,
}: FavoriteFilmsModalProps) {
  const [selected, setSelected] = useState<MovieSummary[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MovieSummary[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelected(initialFavorites.map((f) => f.movie));
      setQuery("");
      setResults([]);
      setError(null);
    }
  }, [initialFavorites, open]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await moviesApi.search(trimmed, 1);
        setResults(res.results.slice(0, 6));
      } catch {
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  function addMovie(movie: MovieSummary) {
    if (selected.length >= 4) return;
    if (selected.some((m) => m.tmdbId === movie.tmdbId)) return;
    setSelected((prev) => [...prev, movie]);
  }

  function removeMovie(tmdbId: number) {
    setSelected((prev) => prev.filter((m) => m.tmdbId !== tmdbId));
  }

  async function handleSave() {
    setError(null);
    setIsSaving(true);
    try {
      const res = await usersApi.updateFavorites(
        selected.map((m) => m.tmdbId),
      );
      onSaved(res.favorites);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not save favorite films.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">
            Favorite Four
          </DialogTitle>
          <DialogDescription>
            Pin up to 4 films to showcase on your profile.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Selected slots */}
          <div className="grid grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((slot) => {
              const movie = selected[slot];
              const posterUrl = movie
                ? tmdbImageUrl(movie.posterPath, "w185")
                : null;
              return (
                <div
                  key={slot}
                  className="relative aspect-[2/3] overflow-hidden rounded-lg border border-dashed border-border bg-background/50"
                >
                  {movie ? (
                    <>
                      {posterUrl ? (
                        <Image
                          src={posterUrl}
                          alt={movie.title}
                          fill
                          sizes="120px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex size-full items-center justify-center p-2 text-center text-[11px] text-muted-foreground">
                          {movie.title}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removeMovie(movie.tmdbId)}
                        aria-label={`Remove ${movie.title}`}
                        className="absolute right-1.5 top-1.5 rounded-full bg-background/85 p-1 text-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground cursor-pointer"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </>
                  ) : (
                    <div className="flex size-full flex-col items-center justify-center gap-1 text-xs text-muted-foreground">
                      <Film className="size-4 opacity-40" />
                      <span>#{slot + 1}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Search input */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder={
                selected.length >= 4
                  ? "Remove a film above to add another"
                  : "Search for a film to add..."
              }
              disabled={selected.length >= 4}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Search results */}
          {isSearching && (
            <div className="flex items-center justify-center py-4 text-sm text-muted-foreground">
              <Loader2 className="mr-2 size-4 animate-spin" />
              Searching...
            </div>
          )}

          {!isSearching && results.length > 0 && (
            <div className="divide-y divide-border rounded-lg border border-border bg-background/40">
              {results.map((movie) => {
                const alreadyPicked = selected.some(
                  (s) => s.tmdbId === movie.tmdbId,
                );
                const posterUrl = tmdbImageUrl(movie.posterPath, "w185");
                return (
                  <div
                    key={movie.tmdbId}
                    className="flex items-center justify-between gap-3 p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative aspect-[2/3] w-9 shrink-0 overflow-hidden rounded border border-border bg-secondary">
                        {posterUrl ? (
                          <Image
                            src={posterUrl}
                            alt={movie.title}
                            fill
                            sizes="36px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="flex size-full items-center justify-center text-muted-foreground">
                            <Film className="size-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {movie.title}
                        </p>
                        {movie.releaseYear && (
                          <p className="text-xs text-muted-foreground">
                            {movie.releaseYear}
                          </p>
                        )}
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={alreadyPicked ? "secondary" : "outline"}
                      disabled={alreadyPicked || selected.length >= 4}
                      onClick={() => addMovie(movie)}
                    >
                      <Plus className="size-3.5" />
                      {alreadyPicked ? "Added" : "Add"}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button type="button" onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="animate-spin" />}
            Save favorites
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
