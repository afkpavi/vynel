# Vynel — Product & Architecture Spec (v1)

Vynel is a Letterboxd-style movie logging & review platform fused with a full social media experience (following, unified feed, threaded posts, reposts, bookmarks, notifications, and 1-on-1 / group DMs).

---

## 1. Tech Stack & Repository Layout

```text
vynel/
├── client/                  # Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui
├── server/                  # Node.js, TypeScript, Express, Prisma, Zod, Better Auth, Socket.IO
├── docs/
│   └── spec.md              # This specification
├── docker-compose.yml       # Local PostgreSQL
└── AGENTS.md                # Repo conventions for AI coding sessions
```

### Key Choices
- **Frontend:** Next.js 16 (App Router) + Tailwind CSS v4 + shadcn/ui. Dark-first cinephile aesthetic (poster-forward layouts, high-contrast dark surfaces, crisp typography).
- **Backend:** Express + TypeScript + Prisma ORM + Zod validation + Socket.IO (real-time notifications & DMs).
- **Database:** PostgreSQL (local dev via root `docker-compose.yml`).
- **Authentication:** Better Auth (cookie-based sessions, email/password + optional Google OAuth, persisted in PostgreSQL).
- **Access Model:** Public profiles, movies, and Explore feed are readable logged-out. Sign-in is required to log, review, post, interact, or DM. *(Private/locked accounts deferred to v2.)*
- **Media Storage:** Local disk uploads in dev behind a swappable `StorageService` interface (ready for Cloudflare R2 / S3 in production).
- **Movie Catalog:** TMDB API proxied through `server/` and cached/upserted into a `Media` table. Movies only in v1, with a `mediaType` column (`MOVIE` now, `TV` in v2).

---

## 2. Core Product Semantics

### Letterboxd Features (v1)
- **Quick Actions (no diary entry required):**
  - Mark movie as **Watched**
  - **Like** (heart) a movie
  - Add/remove from **Watchlist**
  - **Rate** a movie (`0.5` to `5.0` in `0.5` increments, stored as `Int` 1–10 or `Decimal`)
- **Diary Logging & Reviews:**
  - Users can log a movie to their Diary with `watchedDate`, `isRewatch`, optional `rating`, optional `review` (up to **10,000 chars**, Markdown supported), and `hasSpoilers` (renders behind a spoiler blur).
  - Multiple diary logs per movie are supported (for rewatches).
  - Creating a diary log marks the movie as watched, updates the user's current rating (if provided), and creates a corresponding `LOG` entry in the unified feed.
- **Profile:**
  - `@handle`, display name, bio, avatar, banner, **Favorite 4** pinned movies.
  - Tabs: Activity/Posts, Reviews, Diary (grouped by month), Watchlist, Liked Films, Followers/Following.
- *(Deferred to v2: TV shows, Custom Movie Lists, Log Tags, Private Accounts.)*

### Social Features (v1)
- **Unified Feed (`Post`):** Standalone posts, diary logs/reviews, reposts, quote-reposts, and threaded replies all share a unified `Post` entity (`type: POST | LOG | REPOST | QUOTE | REPLY`) so likes, bookmarks, replies, reposts, and feed pagination work uniformly.
- **Content Limits:**
  - Standalone posts & replies: up to **500 chars**, up to **4 images**, optional tagged movie.
  - Reviews (on `LOG` posts): up to **10,000 chars**, Markdown formatting, spoiler blur flag.
- **Threads:** Twitter/X-style threading — replies are first-class `Post` records pointing to `parentId` (and `rootId`), so clicking any reply opens its sub-thread.
- **Interactions:** Like, Repost, Quote-Repost, Reply, Bookmark, Follow/Unfollow.
- **Home Feed:**
  - **Following:** Chronological feed from followed users (plus own posts).
  - **Explore:** Recent & trending activity across Vynel.
- **Real-Time (Socket.IO):**
  - **Notifications:** Likes, replies, reposts/quotes, and new followers with live unread badge.
  - **Direct Messages:** 1-on-1 and Group DM conversations with real-time message delivery and read states.

---

## 3. High-Level Data Model (Prisma Blueprint)

- **Auth & Users:** `User` (Better Auth core + `handle`, `bio`, `avatarUrl`, `bannerUrl`), `Session`, `Account`, `Verification`, `Follow` (`followerId`, `followingId`), `FavoriteFilm` (`userId`, `mediaId`, `position` 1–4).
- **Movies & Letterboxd State:**
  - `Media`: `id`, `tmdbId` (unique per `mediaType`), `mediaType` (`MOVIE`), `title`, `releaseDate`, `posterPath`, `backdropPath`, `overview`, `runtime`, `genres`, `cachedAt`.
  - `UserMediaState`: unique `(userId, mediaId)` storing `watched`, `liked`, `watchlisted`, `rating` (nullable `0.5–5.0`), `updatedAt`.
  - `DiaryLog`: `id`, `userId`, `mediaId`, `watchedDate`, `isRewatch`, `rating`, `review`, `hasSpoilers`, `createdAt`.
- **Unified Social Graph:**
  - `Post`: `id`, `authorId`, `type` (`POST | LOG | REPOST | QUOTE | REPLY`), `content`, `mediaId` (optional tagged movie), `diaryLogId` (unique, for `LOG`), `repostOfId` (for `REPOST`/`QUOTE`), `parentId` & `rootId` (for `REPLY`), `createdAt`.
  - `PostAttachment`: `id`, `postId`, `url`, `width`, `height`, `order`.
  - `PostLike`, `PostBookmark`: unique `(userId, postId)`.
- **Notifications & DMs:**
  - `Notification`: `id`, `recipientId`, `actorId`, `type` (`FOLLOW | LIKE | REPLY | REPOST | QUOTE`), `postId`, `readAt`, `createdAt`.
  - `Conversation` (`isGroup`, `name`), `ConversationMember` (`conversationId`, `userId`, `lastReadAt`), `Message` (`conversationId`, `senderId`, `content`, `createdAt`).

---

## 4. Phased Build Roadmap

### Phase 1 — Monorepo & Foundation
- Root `docker-compose.yml` with PostgreSQL.
- `server/`: Express + TypeScript + Prisma + Zod + Better Auth + `StorageService` (local disk dev adapter) + healthcheck & error-handling middleware.
- `client/`: shadcn/ui setup, dark cinephile design tokens in `globals.css`, API client wrapper (cookies enabled), Auth pages (Sign In / Sign Up / Onboarding handle picker), and responsive App Shell (sidebar nav, top bar, mobile nav).

### Phase 2 — Movie Catalog (TMDB)
- `server/`: TMDB service + endpoints for search, trending/popular, and movie detail (upserting into `Media`).
- `client/`: Movie search, Discover/Browse page, and Movie Detail page (backdrop hero, poster, metadata, cast, aggregate Vynel rating, quick-action bar placeholders).

### Phase 3 — Letterboxd Core
- `server/`: `UserMediaState` endpoints (watched, like, watchlist, rate), `DiaryLog` CRUD (auto-creating a linked `LOG` post), Favorite 4 endpoints, and User Profile endpoints.
- `client/`: Interactive half-star rating control, quick-action bar, "Log or Review" modal (date, rewatch, rating, Markdown review, spoiler toggle), User Profile with Favorite 4 + Diary (grouped by month) + Watchlist + Likes tabs.

### Phase 4 — Social Graph & Unified Feed
- `server/`: Follow/unfollow, Post composer (text + up to 4 uploaded images + optional movie tag), Repost & Quote-Repost, Threaded Replies, Likes & Bookmarks, cursor-paginated Following & Explore feeds.
- `client/`: Feed cards handling all post types (`POST`, `LOG`, `REPOST`, `QUOTE`, `REPLY`) with spoiler blur for reviews, Post Composer modal/inline box, Thread Detail page, Bookmarks page, and Home feed tabs (Following / Explore).

### Phase 5 — Real-Time Notifications & DMs
- `server/`: Socket.IO server sharing Better Auth session cookies, notification creation hooks + REST/socket delivery, 1-on-1 & Group DM endpoints + socket rooms/events.
- `client/`: Socket.IO provider, live Notification badge & Notifications page, and Messages UI (conversation list, create 1-on-1 or group chat, real-time chat thread).
