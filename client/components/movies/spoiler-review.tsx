"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SpoilerReviewProps {
  content: string;
  hasSpoilers: boolean;
  className?: string;
}

export function SpoilerReview({
  content,
  hasSpoilers,
  className,
}: SpoilerReviewProps) {
  const [revealed, setRevealed] = useState(!hasSpoilers);

  return (
    <div className={cn("relative", className)}>
      <div
        className={cn(
          "space-y-2 text-sm leading-relaxed text-foreground/90 [&_blockquote]:border-l-2 [&_blockquote]:border-primary/50 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-muted-foreground [&_em]:italic [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:leading-relaxed [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-5",
          !revealed && "select-none blur-md opacity-40 pointer-events-none",
        )}
      >
        <ReactMarkdown>{content}</ReactMarkdown>
      </div>

      {hasSpoilers && !revealed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-lg bg-background/40 p-4 text-center backdrop-blur-[2px]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
            <EyeOff className="size-3.5" />
            Contains spoilers
          </span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setRevealed(true)}
          >
            <Eye className="size-3.5" />
            Reveal review
          </Button>
        </div>
      )}
    </div>
  );
}
