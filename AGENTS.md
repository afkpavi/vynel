# Vynel — Workspace Guide

Read `docs/spec.md` before designing or implementing features. It is the source of truth for Vynel's v1 architecture, data model, product semantics, and phased roadmap.

## Structure
- `client/`: Next.js 16 (App Router), React 19, Tailwind CSS v4, shadcn/ui (dark-first cinephile theme).
- `server/`: Node.js, TypeScript, Express, Prisma, Zod, Better Auth, Socket.IO.
- `docker-compose.yml`: Local PostgreSQL database.

## Conventions
- Keep changes scoped to the requested phase or feature slice.
- Validate all API inputs with Zod in `server/` and return consistent JSON error shapes.
- Never hardcode secrets or TMDB keys; use `.env` files (with `.env.example` committed).
- All file uploads go through `StorageService` (local disk in dev, swappable to S3/R2).
- Maintain unified `Post` semantics for feed items (`POST | LOG | REPOST | QUOTE | REPLY`).
