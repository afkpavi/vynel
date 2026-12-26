"use client";

import { PostComposer } from "@/components/feed/post-composer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { FeedPost } from "@/lib/social";

interface ComposeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated?: (post: FeedPost) => void;
}

export function ComposeModal({
  open,
  onOpenChange,
  onCreated,
}: ComposeModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-normal">
            New Post
          </DialogTitle>
          <DialogDescription>
            Share a thought, tag a film, or attach up to 4 images.
          </DialogDescription>
        </DialogHeader>

        <PostComposer
          compact
          onCreated={(created) => {
            onOpenChange(false);
            onCreated?.(created);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
