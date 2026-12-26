"use client";

import { useState } from "react";
import Link from "next/link";
import { Clapperboard, Film, MessageSquare, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

type FeedTab = "following" | "explore";

export default function HomePage() {
  const { data: session } = useSession();
  const [activeTab, setActiveTab] = useState<FeedTab>("explore");

  return (
    <div className="mx-auto max-w-2xl border-x border-border min-h-screen">
      {/* Feed Header Tabs */}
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

      {/* Hero / Foundation state */}
      <div className="space-y-6 p-6">
        {!session && (
          <Card className="overflow-hidden border-primary/20 bg-gradient-to-br from-card via-card to-primary/5">
            <CardContent className="space-y-4 p-6">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                <Sparkles className="size-3.5" />
                Cinema, logged &amp; shared
              </div>
              <h1 className="font-serif text-4xl leading-tight tracking-tight">
                Track every film you watch. Talk cinema with friends.
              </h1>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Vynel combines a Letterboxd-style film diary, half-star ratings,
                and spoiler-safe reviews with a real-time social feed.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Button asChild>
                  <Link href="/signup">Create account</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="rounded-xl border border-dashed border-border bg-card/40 p-8 text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-secondary text-primary">
            {activeTab === "following" ? (
              <MessageSquare className="size-5" />
            ) : (
              <Clapperboard className="size-5" />
            )}
          </div>
          <h2 className="text-base font-semibold">
            {activeTab === "following"
              ? "Your Following feed is quiet"
              : "Explore feed ready"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted-foreground">
            {activeTab === "following"
              ? "Follow other cinephiles to see their film logs, reviews, posts, and reposts here."
              : "Movie discovery (Phase 2), watch logging (Phase 3), and the unified social feed (Phase 4) will populate this stream."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              title: "Film Diary",
              desc: "Half-star ratings, rewatches & Markdown reviews",
            },
            {
              title: "Unified Feed",
              desc: "Posts, logs, quotes & threaded replies",
            },
            {
              title: "Live Social",
              desc: "Instant notifications & 1-on-1 / group DMs",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-border bg-card/60 p-4"
            >
              <Film className="mb-2 size-4 text-primary" />
              <p className="text-sm font-medium">{item.title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{item.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
