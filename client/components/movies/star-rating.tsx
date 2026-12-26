"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingInputProps {
  value: number | null;
  onChange: (rating: number | null) => void;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  showClear?: boolean;
}

const SIZE_CLASSES = {
  sm: "size-4",
  md: "size-6",
  lg: "size-7",
};

export function StarRatingInput({
  value,
  onChange,
  disabled = false,
  size = "md",
  showClear = true,
}: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const displayValue = hovered ?? value ?? 0;
  const iconClass = SIZE_CLASSES[size];

  return (
    <div
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHovered(null)}
    >
      <div className="inline-flex items-center gap-0.5" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((star) => {
          const halfVal = star - 0.5;
          const isFull = displayValue >= star;
          const isHalf = !isFull && displayValue >= halfVal;

          return (
            <div key={star} className="relative inline-flex">
              {/* Background empty star */}
              <Star
                className={cn(
                  iconClass,
                  "text-muted-foreground/35 transition-colors",
                )}
              />

              {/* Filled overlay (full or half) */}
              {(isFull || isHalf) && (
                <div
                  className={cn(
                    "pointer-events-none absolute inset-0 overflow-hidden",
                    isHalf ? "w-1/2" : "w-full",
                  )}
                >
                  <Star
                    className={cn(
                      iconClass,
                      "fill-primary text-primary transition-colors",
                    )}
                  />
                </div>
              )}

              {/* Left half hit target (star - 0.5) */}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Rate ${halfVal} stars`}
                onMouseEnter={() => !disabled && setHovered(halfVal)}
                onClick={() =>
                  !disabled && onChange(value === halfVal ? null : halfVal)
                }
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer disabled:cursor-not-allowed"
              />

              {/* Right half hit target (star) */}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Rate ${star} stars`}
                onMouseEnter={() => !disabled && setHovered(star)}
                onClick={() =>
                  !disabled && onChange(value === star ? null : star)
                }
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer disabled:cursor-not-allowed"
              />
            </div>
          );
        })}
      </div>

      {showClear && value !== null && !disabled && (
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Clear rating"
          title="Clear rating"
          className="ml-1 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground cursor-pointer"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}

export function StarRatingDisplay({
  rating,
  size = "sm",
}: {
  rating: number | null;
  size?: "sm" | "md";
}) {
  if (rating === null) return null;
  const iconClass = size === "sm" ? "size-3.5" : "size-4";

  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating} out of 5 stars`}
      title={`${rating.toFixed(1)} / 5`}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const isFull = rating >= star;
        const isHalf = !isFull && rating >= star - 0.5;
        if (!isFull && !isHalf) return null;

        return (
          <span key={star} className="relative inline-flex">
            <Star className={cn(iconClass, "text-muted-foreground/25")} />
            <span
              className={cn(
                "pointer-events-none absolute inset-0 overflow-hidden",
                isHalf ? "w-1/2" : "w-full",
              )}
            >
              <Star className={cn(iconClass, "fill-primary text-primary")} />
            </span>
          </span>
        );
      })}
    </span>
  );
}
