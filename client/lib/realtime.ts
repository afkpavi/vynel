import { apiFetch } from "./api";

export type NotificationType = "FOLLOW" | "LIKE" | "REPLY" | "REPOST" | "QUOTE";

export interface NotificationUser {
  id: string;
  name: string;
  handle: string | null;
  image: string | null;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  readAt: string | null;
  createdAt: string;
  actor: NotificationUser;
  post: {
    id: string;
    type: string;
    content: string | null;
    movieTitle: string | null;
  } | null;
}

export interface DirectMessageItem {
  id: string;
  conversationId: string;
  content: string;
  createdAt: string;
  sender: NotificationUser;
}

export interface ConversationSummary {
  id: string;
  isGroup: boolean;
  name: string | null;
  updatedAt: string;
  unreadCount: number;
  members: NotificationUser[];
  lastMessage: {
    id: string;
    content: string;
    createdAt: string;
    sender: NotificationUser;
  } | null;
}

export const notificationsApi = {
  list: () =>
    apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>(
      "/api/notifications",
    ),

  unreadCount: () =>
    apiFetch<{ unreadCount: number }>("/api/notifications/unread-count"),

  markAllRead: () =>
    apiFetch<{ unreadCount: number }>("/api/notifications/read-all", {
      method: "POST",
    }),

  markRead: (id: string) =>
    apiFetch<{ unreadCount: number }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: "POST" },
    ),
};

export const messagesApi = {
  searchUsers: (q: string) =>
    apiFetch<{ users: NotificationUser[] }>(
      `/api/messages/users/search?q=${encodeURIComponent(q)}`,
    ),

  conversations: () =>
    apiFetch<{ conversations: ConversationSummary[] }>(
      "/api/messages/conversations",
    ),

  createConversation: (payload: {
    memberIds: string[];
    name?: string;
    isGroup?: boolean;
  }) =>
    apiFetch<{ conversation: ConversationSummary }>(
      "/api/messages/conversations",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),

  messages: (conversationId: string) =>
    apiFetch<{ messages: DirectMessageItem[] }>(
      `/api/messages/conversations/${encodeURIComponent(conversationId)}/messages`,
    ),

  sendMessage: (conversationId: string, content: string) =>
    apiFetch<{ message: DirectMessageItem }>(
      `/api/messages/conversations/${encodeURIComponent(conversationId)}/messages`,
      {
        method: "POST",
        body: JSON.stringify({ content }),
      },
    ),

  markRead: (conversationId: string) =>
    apiFetch<void>(
      `/api/messages/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: "POST" },
    ),
};
