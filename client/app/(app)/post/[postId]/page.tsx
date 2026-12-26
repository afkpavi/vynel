"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { PostCard } from "@/components/feed/post-card";
import { PostComposer } from "@/components/feed/post-composer";
import { QuotePostModal } from "@/components/feed/quote-post-modal";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import {
  postsApi,
  type EmbeddedFeedPost,
  type FeedPost,
  type ThreadDetailResponse,
} from "@/lib/social";

export default function PostThreadPage() {
  const params = useParams<{ postId: string }>();
  const router = useRouter();
  const { data: session } = useSession();
  const postId = params?.postId;

  const [thread, setThread] = useState<ThreadDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<EmbeddedFeedPost | null>(null);

  const loadThread = useCallback(async () => {
    if (!postId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await postsApi.thread(postId);
      setThread(res);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not load this thread.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    loadThread();
  }, [loadThread]);

  function handleReplyCreated(reply: FeedPost) {
    setThread((prev) =>
      prev
        ? {
            ...prev,
            post: {
              ...prev.post,
              counts: {
                ...prev.post.counts,
                replies: prev.post.counts.replies + 1,
              },
            },
            replies: [...prev.replies, reply],
          }
        : prev,
    );
  }

  function handleDeleted(deletedId: string) {
    if (thread?.post.id === deletedId) {
      router.push("/");
      return;
    }
    setThread((prev) =>
      prev
        ? {
            ...prev,
            ancestors: prev.ancestors.filter((p) => p.id !== deletedId),
            replies: prev.replies.filter((p) => p.id !== deletedId),
          }
        : prev,
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl border-x border-border">
      {/* Sticky Header */}
      <div className="sticky top-14 z-20 flex items-center gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md lg:top-0">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.back()}
          aria-label="Go back"
        >
          <ArrowLeft className="size-4" />
        </Button>
        <h1 className="font-serif text-xl tracking-tight">Thread</h1>
      </div>

      {isLoading ? (
        <div className="space-y-4 p-4">
          <div className="flex gap-3">
            <Skeleton className="size-10 rounded-full" />
            <div className="flex-1 space-y-2.5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-24 w-full" />
            </div>
          </div>
        </div>
      ) : error || !thread ? (
        <div className="p-12 text-center">
          <AlertCircle className="mx-auto mb-3 size-8 text-destructive" />
          <h2 className="text-base font-semibold">Post unavailable</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {error ?? "This post may have been deleted."}
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href="/">Back to Home</Link>
          </Button>
        </div>
      ) : (
        <div>
          {/* Ancestor chain */}
          {thread.ancestors.map((ancestor) => (
            <PostCard
              key={ancestor.id}
              post={ancestor}
              onQuote={setQuoteTarget}
              onDeleted={handleDeleted}
            />
          ))}

          {/* Focused post */}
          <PostCard
            post={thread.post}
            isFocused
            onQuote={setQuoteTarget}
            onDeleted={handleDeleted}
          />

          {/* Reply composer */}
          {session ? (
            <PostComposer
              parentId={thread.post.id}
              placeholder={`Reply to ${thread.post.author.handle ? `@${thread.post.author.handle}` : thread.post.author.name}...`}
              submitLabel="Reply"
              onCreated={handleReplyCreated}
            />
          ) : (
            <div className="border-b border-border p-4 text-center text-sm text-muted-foreground">
              <Link href="/login" className="text-primary hover:underline">
                Sign in
              </Link>{" "}
              to reply to this thread.
            </div>
          )}

          {/* Replies */}
          {thread.replies.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No replies yet. Start the conversation above.
            </div>
          ) : (
            <div>
              {thread.replies.map((reply) => (
                <PostCard
                  key={reply.id}
                  post={reply}
                  onQuote={setQuoteTarget}
                  onDeleted={handleDeleted}
                />
              ))}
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
