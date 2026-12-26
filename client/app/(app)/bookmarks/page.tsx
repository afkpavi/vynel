"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Loader2 } from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { QuotePostModal } from "@/components/feed/quote-post-modal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  feedApi,
  type EmbeddedFeedPost,
  type FeedPost,
} from "@/lib/social";

export default function BookmarksPage() {
  const { data: session, isPending } = useSession();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [quoteTarget, setQuoteTarget] = useState<EmbeddedFeedPost | null>(null);

  const loadBookmarks = useCallback(async () => {
    if (!session) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await feedApi.bookmarks();
      setPosts(res.items);
      setNextCursor(res.nextCursor);
    } catch {
      setPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (isPending) return;
    loadBookmarks();
  }, [isPending, loadBookmarks]);

  async function handleLoadMore() {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res = await feedApi.bookmarks(nextCursor);
      setPosts((prev) => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } finally {
      setIsLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl border-x border-border">
      <div className="sticky top-14 z-20 border-b border-border bg-background/85 px-5 py-4 backdrop-blur-md lg:top-0">
        <h1 className="font-serif text-2xl tracking-tight">Bookmarks</h1>
        <p className="text-xs text-muted-foreground">
          Posts and reviews you&apos;ve saved for later.
        </p>
      </div>

      {isPending || isLoading ? (
        <div className="divide-y divide-border">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3 p-4">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-14 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : !session ? (
        <div className="p-12 text-center">
          <Bookmark className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">Sign in to view bookmarks</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Save reviews, film recommendations, and threads to revisit anytime.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <div className="p-12 text-center">
          <Bookmark className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">No bookmarks yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tap the bookmark icon on any post or review to save it here.
          </p>
        </div>
      ) : (
        <div>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onQuote={setQuoteTarget}
              onDeleted={(id) =>
                setPosts((prev) => prev.filter((p) => p.id !== id))
              }
            />
          ))}
          {nextCursor && (
            <div className="flex justify-center py-6">
              <Button
                variant="outline"
                size="sm"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
              >
                {isLoadingMore && <Loader2 className="animate-spin" />}
                Load more
              </Button>
            </div>
          )}
        </div>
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
