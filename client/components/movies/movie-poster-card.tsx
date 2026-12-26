import Image from "next/image";
import Link from "next/link";
import { Film, Star } from "lucide-react";
import { tmdbImageUrl, type MovieSummary } from "@/lib/movies";

interface MoviePosterCardProps {
  movie: MovieSummary;
  priority?: boolean;
}

export function MoviePosterCard({
  movie,
  priority = false,
}: MoviePosterCardProps) {
  const posterUrl = tmdbImageUrl(movie.posterPath, "w342");

  return (
    <Link
      href={`/movies/${movie.tmdbId}`}
      className="group flex flex-col gap-2 focus-visible:outline-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg border border-border bg-card shadow-sm transition-all duration-200 group-hover:border-primary/60 group-hover:shadow-lg group-hover:shadow-primary/5 group-focus-visible:ring-2 group-focus-visible:ring-ring">
        {posterUrl ? (
          <Image
            src={posterUrl}
            alt={movie.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 200px"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-secondary/40 p-4 text-center text-muted-foreground">
            <Film className="size-7 opacity-60" />
            <span className="line-clamp-2 text-xs font-medium">
              {movie.title}
            </span>
          </div>
        )}

        {movie.voteAverage !== null && movie.voteAverage > 0 && (
          <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-background/85 px-1.5 py-0.5 text-[11px] font-semibold text-foreground backdrop-blur-sm ring-1 ring-border/70">
            <Star className="size-3 fill-primary text-primary" />
            <span>{movie.voteAverage.toFixed(1)}</span>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-0.5 px-0.5">
        <p className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
          {movie.title}
        </p>
        {movie.releaseYear && (
          <p className="text-xs text-muted-foreground">{movie.releaseYear}</p>
        )}
      </div>
    </Link>
  );
}
