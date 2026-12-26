"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Clapperboard, Loader2, MessageSquare, Sparkles } from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { PostComposer } from "@/components/feed/post-composer";
import { QuotePostModal } from "@/components/feed/quote-post-modal";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  feedApi,
  type EmbeddedFeedPost,
  type FeedPost,
} from "@/lib/social";
import { cn } from "@/lib/utils";

type FeedTab = "following" | "explore";

export default function HomePage() {
  const { data: session, isPending: isSessionPending } = useSession();
  const [activeTab, setActiveTab] = useState<FeedTab>("explore");

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [quoteTarget, setQuoteTarget] = useState<EmbeddedFeedPost | null>(null);

  const loadFeed = useCallback(async () => {
    if (activeTab === "following" && !session) {
      setPosts([]);
      setNextCursor(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const res =
        activeTab === "following"
          ? await feedApi.following()
          : await feedApi.explore();
      setPosts(res.items);
      setNextCursor(res.nextCursor);
    } catch {
      setPosts([]);
      setNextCursor(null);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, session]);

  useEffect(() => {
    if (isSessionPending) return;
    loadFeed();
  }, [isSessionPending, loadFeed]);

  async function handleLoadMore() {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const res =
        activeTab === "following"
          ? await feedApi.following(nextCursor)
          : await feedApi.explore(nextCursor);
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...res.items.filter((p) => !seen.has(p.id))];
      });
      setNextCursor(res.nextCursor);
    } catch {
      // Ignore transient error
    } finally {
      setIsLoadingMore(false);
    }
  }

  function handleCreated(newPost: FeedPost) {
    setPosts((prev) => [newPost, ...prev]);
  }

  function handleDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl border-x border-border">
      {/* Sticky Tabs */}
      <div className="sticky top-14 z-20 flex border-b border-border bg-background/85 backdrop-blur-md lg:top-0">
        {(["following", "explore"] as const).map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "relative flex-1 py-3.5 text-center text-sm font-medium capitalize transition-colors cursor-pointer",
                isActive
                  ? "text-foreground"
                  : "text-muted-foreground hover:bg-secondary/40 hover:text-foreground",
              )}
            >
              {tab}
              {isActive && (
                <span className="absolute inset-x-12 bottom-0 h-0.5 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Inline composer when signed in */}
      {session ? (
        <PostComposer onCreated={handleCreated} />
      ) : (
        <div className="border-b border-border p-5">
          <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/5">
            <CardContent className="space-y-3.5 p-5">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Sparkles className="size-3.5" />
                Cinema, logged &amp; shared
              </div>
              <h1 className="font-serif text-3xl leading-tight tracking-tight sm:text-4xl">
                Track every film you watch. Talk cinema with friends.
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Log movies, write spoiler-safe reviews, and join the cinephile
                timeline.
              </p>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Button asChild size="sm">
                  <Link href="/signup">Create account</Link>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Feed Stream */}
      {isLoading ? (
        <div className="divide-y divide-border">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex gap-3 p-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2.5">
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-16 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : activeTab === "following" && !session ? (
        <div className="p-12 text-center">
          <MessageSquare className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">Sign in to see your feed</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Follow other cinephiles to see their film logs, reviews, and posts
            chronologically.
          </p>
          <Button asChild size="sm" className="mt-4">
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      ) : posts.length === 0 ? (
        <div className="p-12 text-center">
          <Clapperboard className="mx-auto mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-semibold">
            {activeTab === "following"
              ? "Your Following feed is quiet"
              : "No posts on Vynel yet"}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            {activeTab === "following"
              ? "Follow other film lovers or log your first movie to kick things off."
              : "Be the first to share a post or log a film from Discover."}
          </p>
          <Button asChild size="sm" variant="outline" className="mt-4">
            <Link href="/discover">Explore films</Link>
          </Button>
        </div>
      ) : (
        <div>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onQuote={setQuoteTarget}
              onDeleted={handleDeleted}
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
        onCreated={handleCreated}
      />
    </div>
  );
}
