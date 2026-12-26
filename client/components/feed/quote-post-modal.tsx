"use client";

import { PostComposer } from "@/components/feed/post-composer";
import { StarRatingDisplay } from "@/components/movies/star-rating";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { EmbeddedFeedPost, FeedPost } from "@/lib/social";

interface QuotePostModalProps {
  target: EmbeddedFeedPost | null;
  onOpenChange: (open: boolean) => void;
  onCreated?: (post: FeedPost) => void;
}

export function QuotePostModal({
  target,
  onOpenChange,
  onCreated,
}: QuotePostModalProps) {
  return (
    <Dialog open={Boolean(target)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">
            Quote Post
          </DialogTitle>
          <DialogDescription>
            Add your commentary to share with your followers.
          </DialogDescription>
        </DialogHeader>

        {target && (
          <div className="space-y-3">
            <PostComposer
              compact
              quoteOfId={target.id}
              placeholder="Add your take..."
              submitLabel="Quote"
              onCreated={(created) => {
                onOpenChange(false);
                onCreated?.(created);
              }}
            />

            <div className="rounded-lg border border-border bg-background/60 p-3 text-xs">
              <p className="font-semibold text-foreground">
                {target.author.name}{" "}
                {target.author.handle && (
                  <span className="font-normal text-muted-foreground">
                    @{target.author.handle}
                  </span>
                )}
              </p>
              {target.type === "LOG" && target.media ? (
                <div className="mt-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{target.media.title}</span>
                    <StarRatingDisplay
                      rating={target.diaryLog?.rating ?? null}
                    />
                  </div>
                  {target.diaryLog?.review && (
                    <p className="line-clamp-3 text-muted-foreground">
                      {target.diaryLog.hasSpoilers
                        ? "Contains spoilers"
                        : target.diaryLog.review}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-1 line-clamp-3 text-muted-foreground">
                  {target.content}
                </p>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
