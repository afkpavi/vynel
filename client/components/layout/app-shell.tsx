"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  Bookmark,
  Compass,
  Film,
  Home,
  LogOut,
  Mail,
  Plus,
  User,
} from "lucide-react";
import { ComposeModal } from "@/components/feed/compose-modal";
import { useRealtime } from "@/components/providers/realtime-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { signOut, useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

interface SessionUserWithHandle {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  handle?: string | null;
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "Discover", icon: Compass },
  { href: "/notifications", label: "Notifications", icon: Bell },
  { href: "/messages", label: "Messages", icon: Mail },
  { href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { unreadNotifications } = useRealtime();
  const [composeOpen, setComposeOpen] = useState(false);

  const user = session?.user as SessionUserWithHandle | undefined;

  useEffect(() => {
    if (!isPending && user && !user.handle) {
      router.replace("/onboarding");
    }
  }, [isPending, router, user]);

  async function handleSignOut() {
    await signOut();
    router.refresh();
  }

  function handleOpenCompose() {
    if (!user) {
      router.push("/login");
      return;
    }
    setComposeOpen(true);
  }

  const profileHref = user?.handle ? `/u/${user.handle}` : "/login";

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur-md lg:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary ring-1 ring-primary/30">
            <Film className="size-4" />
          </span>
          <span className="font-serif text-2xl tracking-tight">Vynel</span>
        </Link>

        {isPending ? (
          <Skeleton className="size-8 rounded-full" />
        ) : user ? (
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={handleOpenCompose}>
              <Plus className="size-4" />
              Post
            </Button>
            <Link href={profileHref}>
              <Avatar className="size-8">
                {user.image && <AvatarImage src={user.image} alt={user.name} />}
                <AvatarFallback>
                  {user.name.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
            </Link>
          </div>
        ) : (
          <Button asChild size="sm">
            <Link href="/login">Sign in</Link>
          </Button>
        )}
      </header>

      <div className="mx-auto flex max-w-6xl">
        {/* Desktop left sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-border px-4 py-6 lg:flex">
          <div className="space-y-6">
            <Link
              href="/"
              className="flex items-center gap-2.5 px-3 transition-opacity hover:opacity-90"
            >
              <span className="flex size-9 items-center justify-center rounded-xl bg-primary/15 text-primary ring-1 ring-primary/30">
                <Film className="size-5" />
              </span>
              <span className="font-serif text-3xl tracking-tight">Vynel</span>
            </Link>

            <nav className="space-y-1" aria-label="Primary">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-secondary text-foreground"
                        : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-5",
                        isActive ? "text-primary" : "text-muted-foreground",
                      )}
                    />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/notifications" &&
                      unreadNotifications > 0 && (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                          {unreadNotifications > 99
                            ? "99+"
                            : unreadNotifications}
                        </span>
                      )}
                  </Link>
                );
              })}

              <Link
                href={profileHref}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  pathname.startsWith("/u/")
                    ? "bg-secondary text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
                )}
              >
                <User
                  className={cn(
                    "size-5",
                    pathname.startsWith("/u/")
                      ? "text-primary"
                      : "text-muted-foreground",
                  )}
                />
                Profile
              </Link>
            </nav>

            <Button className="w-full" onClick={handleOpenCompose}>
              <Plus className="size-4" />
              New Post
            </Button>
          </div>

          <div className="space-y-4">
            <Separator />
            {isPending ? (
              <div className="flex items-center gap-3 px-2">
                <Skeleton className="size-9 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            ) : user ? (
              <div className="flex items-center justify-between gap-2 px-1">
                <Link
                  href={profileHref}
                  className="flex min-w-0 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-secondary/60"
                >
                  <Avatar className="size-9">
                    {user.image && (
                      <AvatarImage src={user.image} alt={user.name} />
                    )}
                    <AvatarFallback>
                      {user.name.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium leading-tight">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      @{user.handle ?? "setup"}
                    </p>
                  </div>
                </Link>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleSignOut}
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="size-4 text-muted-foreground" />
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <Button asChild className="w-full">
                  <Link href="/signup">Join Vynel</Link>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* Main content column */}
        <main className="min-h-screen flex-1 pb-20 lg:pb-8">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-center justify-around border-t border-border bg-background/90 px-2 backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              {item.href === "/notifications" && unreadNotifications > 0 && (
                <span className="absolute right-2 top-1 size-2 rounded-full bg-primary" />
              )}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <ComposeModal
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onCreated={() => {
          router.refresh();
        }}
      />
    </div>
  );
}
