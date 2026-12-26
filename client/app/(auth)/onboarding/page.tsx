"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Upload, XCircle } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, meApi } from "@/lib/api";
import { useSession } from "@/lib/auth-client";

export default function OnboardingPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  const [handleStatus, setHandleStatus] = useState<
    "idle" | "checking" | "available" | "unavailable"
  >("idle");
  const [handleReason, setHandleReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
    if (session?.user) {
      setName((prev) => prev || session.user.name || "");
      setAvatarPreview((prev) => prev || session.user.image || null);
    }
  }, [isPending, router, session]);

  useEffect(() => {
    const trimmed = handle.trim().toLowerCase();
    if (!trimmed) {
      setHandleStatus("idle");
      setHandleReason(null);
      return;
    }

    setHandleStatus("checking");
    const timer = setTimeout(async () => {
      try {
        const res = await meApi.checkHandle(trimmed);
        if (res.available) {
          setHandleStatus("available");
          setHandleReason(null);
        } else {
          setHandleStatus("unavailable");
          setHandleReason(res.reason ?? "Unavailable");
        }
      } catch {
        setHandleStatus("idle");
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [handle]);

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (handleStatus === "unavailable") {
      setError(handleReason ?? "Please choose an available handle.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (avatarFile) {
        await meApi.uploadAvatar(avatarFile);
      }

      await meApi.update({
        name: name.trim(),
        handle: handle.trim().toLowerCase(),
        bio: bio.trim(),
      });

      router.push("/");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Could not save profile. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isPending || !session) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const initials = (name || session.user.name || "V")
    .slice(0, 2)
    .toUpperCase();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Set up your profile</CardTitle>
        <CardDescription>
          Choose your @handle and customize how other film lovers see you.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-4">
            <Avatar className="size-16">
              {avatarPreview && <AvatarImage src={avatarPreview} alt="Avatar" />}
              <AvatarFallback className="text-base">{initials}</AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <Label
                htmlFor="avatar-upload"
                className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border bg-secondary px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-secondary/80"
              >
                <Upload className="size-3.5" />
                Upload photo
              </Label>
              <input
                id="avatar-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={handleAvatarChange}
              />
              <p className="text-xs text-muted-foreground">
                JPG, PNG, WebP, or GIF up to 5 MB.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="handle">Handle</Label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                @
              </span>
              <Input
                id="handle"
                type="text"
                placeholder="cinephile"
                value={handle}
                onChange={(e) =>
                  setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, ""))
                }
                className="pl-7 pr-9"
                minLength={3}
                maxLength={24}
                required
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                {handleStatus === "checking" && (
                  <Loader2 className="size-4 animate-spin text-muted-foreground" />
                )}
                {handleStatus === "available" && (
                  <CheckCircle2 className="size-4 text-emerald-400" />
                )}
                {handleStatus === "unavailable" && (
                  <XCircle className="size-4 text-destructive" />
                )}
              </span>
            </div>
            {handleStatus === "unavailable" && handleReason && (
              <p className="text-xs text-destructive">{handleReason}</p>
            )}
            {handleStatus === "available" && (
              <p className="text-xs text-emerald-400">Handle is available</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Display name</Label>
            <Input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              placeholder="Favorite directors, genres, or what you're watching lately..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={240}
            />
            <p className="text-right text-xs text-muted-foreground">
              {bio.length}/240
            </p>
          </div>
        </CardContent>

        <CardFooter>
          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting || handleStatus === "checking"}
          >
            {isSubmitting && <Loader2 className="animate-spin" />}
            Finish setup
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
