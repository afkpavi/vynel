"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  Mail,
  MessageSquarePlus,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import { useRealtime } from "@/components/providers/realtime-provider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/lib/auth-client";
import {
  messagesApi,
  type ConversationSummary,
  type DirectMessageItem,
  type NotificationUser,
} from "@/lib/realtime";
import { formatRelativeTime } from "@/lib/social";
import { cn } from "@/lib/utils";

function getConversationTitle(
  conv: ConversationSummary,
  currentUserId: string,
) {
  if (conv.isGroup) {
    if (conv.name) return conv.name;
    const others = conv.members.filter((m) => m.id !== currentUserId);
    return others.map((m) => m.name).join(", ") || "Group chat";
  }
  const other = conv.members.find((m) => m.id !== currentUserId);
  return other?.name ?? "Direct message";
}

function getConversationSubtitle(
  conv: ConversationSummary,
  currentUserId: string,
) {
  if (conv.isGroup) {
    return `${conv.members.length} members`;
  }
  const other = conv.members.find((m) => m.id !== currentUserId);
  return other?.handle ? `@${other.handle}` : "";
}

function MessagesContent() {
  const searchParams = useSearchParams();
  const initialConversationId = searchParams.get("c");
  const { data: session, isPending } = useSession();
  const { socket } = useRealtime();
  const currentUserId = session?.user?.id ?? "";

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialConversationId,
  );
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [isLoadingConvs, setIsLoadingConvs] = useState(true);
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false);

  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // New conversation modal state
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [userResults, setUserResults] = useState<NotificationUser[]>([]);
  const [pickedUsers, setPickedUsers] = useState<NotificationUser[]>([]);
  const [groupName, setGroupName] = useState("");
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [isCreatingConv, setIsCreatingConv] = useState(false);

  const loadConversations = useCallback(async () => {
    if (!session) {
      setIsLoadingConvs(false);
      return;
    }
    setIsLoadingConvs(true);
    try {
      const res = await messagesApi.conversations();
      setConversations(res.conversations);
      setSelectedId((prev) => prev ?? res.conversations[0]?.id ?? null);
    } catch {
      setConversations([]);
    } finally {
      setIsLoadingConvs(false);
    }
  }, [session]);

  useEffect(() => {
    if (isPending) return;
    loadConversations();
  }, [isPending, loadConversations]);

  // Load messages when selected conversation changes
  useEffect(() => {
    if (!selectedId || !session) {
      setMessages([]);
      return;
    }

    let cancelled = false;
    setIsLoadingMsgs(true);
    messagesApi
      .messages(selectedId)
      .then((res) => {
        if (cancelled) return;
        setMessages(res.messages);
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedId ? { ...c, unreadCount: 0 } : c)),
        );
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMsgs(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, session]);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Listen for real-time DM events
  useEffect(() => {
    if (!socket) return;

    function handleIncomingMessage(payload: { message: DirectMessageItem }) {
      const msg = payload.message;

      if (msg.conversationId === selectedId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg];
        });
        if (msg.sender.id !== currentUserId) {
          void messagesApi.markRead(msg.conversationId);
        }
      }

      setConversations((prev) => {
        const exists = prev.some((c) => c.id === msg.conversationId);
        if (!exists) {
          void loadConversations();
          return prev;
        }
        const updated = prev.map((c) => {
          if (c.id !== msg.conversationId) return c;
          const shouldIncrementUnread =
            msg.conversationId !== selectedId &&
            msg.sender.id !== currentUserId;
          return {
            ...c,
            updatedAt: msg.createdAt,
            unreadCount: shouldIncrementUnread ? c.unreadCount + 1 : 0,
            lastMessage: {
              id: msg.id,
              content: msg.content,
              createdAt: msg.createdAt,
              sender: msg.sender,
            },
          };
        });
        return updated.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
        );
      });
    }

    function handleIncomingConversation(payload: {
      conversation: ConversationSummary;
    }) {
      setConversations((prev) => {
        if (prev.some((c) => c.id === payload.conversation.id)) return prev;
        return [payload.conversation, ...prev];
      });
    }

    socket.on("dm:message", handleIncomingMessage);
    socket.on("dm:conversation", handleIncomingConversation);
    return () => {
      socket.off("dm:message", handleIncomingMessage);
      socket.off("dm:conversation", handleIncomingConversation);
    };
  }, [currentUserId, loadConversations, selectedId, socket]);

  // Search users inside New Message modal
  useEffect(() => {
    const trimmed = userQuery.trim();
    if (!newChatOpen || !trimmed) {
      setUserResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingUsers(true);
      try {
        const res = await messagesApi.searchUsers(trimmed);
        setUserResults(res.users);
      } catch {
        setUserResults([]);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [newChatOpen, userQuery]);

  async function handleSendMessage(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const content = draft.trim();
    if (!selectedId || !content || isSending) return;

    setIsSending(true);
    setDraft("");
    try {
      const res = await messagesApi.sendMessage(selectedId, content);
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
    } catch {
      setDraft(content);
    } finally {
      setIsSending(false);
    }
  }

  async function handleCreateConversation() {
    if (pickedUsers.length === 0 || isCreatingConv) return;
    setIsCreatingConv(true);
    try {
      const isGroup = pickedUsers.length > 1;
      const res = await messagesApi.createConversation({
        memberIds: pickedUsers.map((u) => u.id),
        isGroup,
        ...(isGroup && groupName.trim() ? { name: groupName.trim() } : {}),
      });

      setConversations((prev) => {
        if (prev.some((c) => c.id === res.conversation.id)) return prev;
        return [res.conversation, ...prev];
      });
      setSelectedId(res.conversation.id);
      setNewChatOpen(false);
      setPickedUsers([]);
      setGroupName("");
      setUserQuery("");
    } finally {
      setIsCreatingConv(false);
    }
  }

  if (isPending) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <Skeleton className="h-[75vh] w-full rounded-xl" />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="mx-auto max-w-2xl border-x border-border min-h-screen p-12 text-center">
        <Mail className="mx-auto mb-3 size-8 text-muted-foreground" />
        <h1 className="font-serif text-3xl">Messages</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sign in to start 1-on-1 and group chats with other film lovers.
        </p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/login">Sign in</Link>
        </Button>
      </div>
    );
  }

  const activeConversation =
    conversations.find((c) => c.id === selectedId) ?? null;

  return (
    <div className="mx-auto flex h-[calc(100vh-3.5rem)] max-w-5xl border-x border-border lg:h-screen">
      {/* Left Conversation List */}
      <section
        className={cn(
          "flex w-full shrink-0 flex-col border-r border-border md:w-80",
          selectedId && "hidden md:flex",
        )}
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <h1 className="font-serif text-2xl tracking-tight">Messages</h1>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setNewChatOpen(true)}
            title="New message"
            aria-label="New message"
          >
            <MessageSquarePlus className="size-5" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-border/60">
          {isLoadingConvs ? (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-40" />
                  </div>
                </div>
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium">No conversations yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Start a 1-on-1 or group chat about your latest watch.
              </p>
              <Button
                size="sm"
                className="mt-4"
                onClick={() => setNewChatOpen(true)}
              >
                New message
              </Button>
            </div>
          ) : (
            conversations.map((conv) => {
              const title = getConversationTitle(conv, currentUserId);
              const other = !conv.isGroup
                ? conv.members.find((m) => m.id !== currentUserId)
                : null;
              const isSelected = conv.id === selectedId;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-secondary/50 cursor-pointer",
                    isSelected && "bg-secondary/80",
                  )}
                >
                  {conv.isGroup ? (
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-primary/15 text-primary">
                      <Users className="size-4" />
                    </div>
                  ) : (
                    <Avatar className="size-10 shrink-0">
                      {other?.image && (
                        <AvatarImage src={other.image} alt={title} />
                      )}
                      <AvatarFallback>
                        {title.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold">{title}</p>
                      {conv.lastMessage && (
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {formatRelativeTime(conv.lastMessage.createdAt)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs text-muted-foreground">
                        {conv.lastMessage
                          ? `${conv.isGroup ? `${conv.lastMessage.sender.name}: ` : ""}${conv.lastMessage.content}`
                          : "No messages yet"}
                      </p>
                      {conv.unreadCount > 0 && (
                        <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
                          {conv.unreadCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Right Chat Pane */}
      <section
        className={cn(
          "flex flex-1 flex-col",
          !selectedId && "hidden md:flex",
        )}
      >
        {activeConversation ? (
          <>
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setSelectedId(null)}
                aria-label="Back to conversations"
              >
                <ArrowLeft className="size-4" />
              </Button>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {getConversationTitle(activeConversation, currentUserId)}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {getConversationSubtitle(activeConversation, currentUserId)}
                </p>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {isLoadingMsgs ? (
                <div className="flex h-full items-center justify-center">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Say hello to start the conversation.
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender.id === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex items-end gap-2",
                        isMine ? "justify-end" : "justify-start",
                      )}
                    >
                      {!isMine && (
                        <Avatar className="size-7 shrink-0">
                          {msg.sender.image && (
                            <AvatarImage
                              src={msg.sender.image}
                              alt={msg.sender.name}
                            />
                          )}
                          <AvatarFallback className="text-[10px]">
                            {msg.sender.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div
                        className={cn(
                          "max-w-[75%] space-y-1 rounded-2xl px-3.5 py-2 text-sm",
                          isMine
                            ? "rounded-br-sm bg-primary text-primary-foreground"
                            : "rounded-bl-sm bg-secondary text-secondary-foreground",
                        )}
                      >
                        {!isMine && activeConversation.isGroup && (
                          <p className="text-[11px] font-semibold opacity-80">
                            {msg.sender.name}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-2 border-t border-border p-3"
            >
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Write a message..."
                maxLength={2000}
                className="flex-1 bg-card/80"
              />
              <Button
                type="submit"
                size="icon"
                disabled={!draft.trim() || isSending}
                aria-label="Send message"
              >
                <Send className="size-4" />
              </Button>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <Mail className="mb-3 size-9 text-muted-foreground" />
            <p className="font-serif text-2xl">Select a conversation</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Choose an existing thread or start a new 1-on-1 or group chat.
            </p>
            <Button
              size="sm"
              className="mt-4"
              onClick={() => setNewChatOpen(true)}
            >
              New message
            </Button>
          </div>
        )}
      </section>

      {/* New Conversation Modal */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl font-normal">
              New Message
            </DialogTitle>
            <DialogDescription>
              Pick one person for a 1-on-1 chat, or multiple people for a group
              DM.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {pickedUsers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {pickedUsers.map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs text-primary"
                  >
                    <span>@{u.handle ?? u.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPickedUsers((prev) =>
                          prev.filter((p) => p.id !== u.id),
                        )
                      }
                      className="cursor-pointer"
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {pickedUsers.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="group-name">Group name (optional)</Label>
                <Input
                  id="group-name"
                  placeholder="Friday Night Criterion Club"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  maxLength={60}
                />
              </div>
            )}

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search users by @handle or name..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            {isSearchingUsers && (
              <p className="text-center text-xs text-muted-foreground">
                Searching...
              </p>
            )}

            {!isSearchingUsers && userResults.length > 0 && (
              <div className="max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-background/50">
                {userResults.map((u) => {
                  const isPicked = pickedUsers.some((p) => p.id === u.id);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        if (isPicked) {
                          setPickedUsers((prev) =>
                            prev.filter((p) => p.id !== u.id),
                          );
                        } else {
                          setPickedUsers((prev) => [...prev, u]);
                        }
                      }}
                      className={cn(
                        "flex w-full items-center justify-between gap-3 p-2.5 text-left transition-colors hover:bg-secondary/60 cursor-pointer",
                        isPicked && "bg-primary/10",
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar className="size-8">
                          {u.image && (
                            <AvatarImage src={u.image} alt={u.name} />
                          )}
                          <AvatarFallback className="text-xs">
                            {u.name.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {u.name}
                          </p>
                          {u.handle && (
                            <p className="truncate text-xs text-muted-foreground">
                              @{u.handle}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-medium text-primary">
                        {isPicked ? "Selected" : "Add"}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setNewChatOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={pickedUsers.length === 0 || isCreatingConv}
              onClick={handleCreateConversation}
            >
              {isCreatingConv && <Loader2 className="animate-spin" />}
              {pickedUsers.length > 1 ? "Create group" : "Start chat"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl p-6">
          <Skeleton className="h-[75vh] w-full rounded-xl" />
        </div>
      }
    >
      <MessagesContent />
    </Suspense>
  );
}
