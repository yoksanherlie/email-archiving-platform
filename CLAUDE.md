# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

"Sentinel" — a communications surveillance & archive platform for EU/UK regulated financial institutions (MiFID II, FCA SYSC 10A, MAR). Compliance officers search archived communications, AI scores them for conduct risk, officers flag messages and group them into investigation cases. Every supervisory action is recorded in an append-only audit log.

The repo is linked to a [v0](https://v0.app) project; chats on v0 push commits directly and merges to `main` auto-deploy on Vercel. Hand edits and v0 edits share the same `main`.

## Commands

```bash
pnpm dev      # next dev — local dev server on :3000
pnpm build    # next build
pnpm start    # next start (after build)
pnpm lint     # eslint .
```

Use `pnpm` (there is a `pnpm-lock.yaml` and `pnpm-workspace.yaml`). There is no test suite.

`next.config.mjs` sets `typescript.ignoreBuildErrors: true`, so `pnpm build` will NOT catch type errors — run `pnpm lint` and rely on the editor/`tsc` to surface type problems.

## Stack

- Next.js 16 App Router with React Server Components, React 19, TypeScript.
- Tailwind CSS v4 (config-less, via `@tailwindcss/postcss`; theme in `app/globals.css`).
- shadcn/ui components under `components/ui` (style `base-nova`, built on `@base-ui/react`, icons from `lucide-react`). `sonner` for toasts.
- Postgres (`pg`), Vercel Blob, and the Vercel AI Gateway (`ai` SDK).

## Architecture

**Data access is centralized.** All SQL lives in `lib/queries.ts`; nothing else issues queries directly. Every query goes through `lib/db.ts` (`query()` / `withConnection()`). When adding a feature, add a function to `lib/queries.ts` rather than inlining SQL in a route or component.

**Database connection uses AWS RDS IAM auth, not a static password.** `lib/db.ts` builds the `pg` Pool with `password: () => signer.getAuthToken()` — an RDS auth token minted on demand via `@aws-sdk/rds-signer` using Vercel OIDC credentials (`AWS_ROLE_ARN`). Do not add a `PGPASSWORD`; the token is short-lived and fetched per connection.

**Two distinct data-fetching patterns:**
- **Server Components** (e.g. `app/page.tsx`, most `app/**/page.tsx`) import from `lib/queries.ts` and `await` them directly. These pages are marked `export const dynamic = "force-dynamic"`.
- **Client Components** (under `components/`) fetch via SWR against `app/api/**/route.ts` JSON endpoints. Mutations (flag, review status, case changes) go through these API routes.

So `lib/queries.ts` is consumed both directly (server pages) and indirectly (API routes called by SWR client components).

**AI supervision** lives in `lib/supervision.ts` (`server-only`). `analyzeMessage()` calls the AI SDK `generateText` with `Output.object` against `supervisionSchema` (a Zod schema) using model `openai/gpt-5-mini` via the Vercel AI Gateway (`AI_GATEWAY_API_KEY`). The risk taxonomy (`RISK_LABELS`) is intentionally identical to the manual `FlagReason` enum in `lib/types.ts` so AI labels and officer-raised flags share one taxonomy.
- `POST /api/supervision/scan` processes unanalyzed messages in batches of `BATCH_SIZE` (8); `maxDuration = 300`. The scan button polls/triggers this. `GET` returns the pending count.
- `lib/queries.ts#applyAiAnalysis` writes scores back and **auto-raises a flag** when `recommend_flag` or score ≥ `AUTO_FLAG_THRESHOLD` (60). AI flags use `flagged_by = AI_SUPERVISOR` ("AI Supervisor") to distinguish them from officer flags, and are de-duplicated (one open AI flag per message).

**Audit trail.** Every mutating query in `lib/queries.ts` also calls `logAudit(...)` to insert into the append-only `audit_log`. Preserve this — any new supervisory mutation should log a corresponding audit entry.

**No authentication yet.** The acting user is hardcoded as `CURRENT_OFFICER` in `lib/queries.ts`. `app/api/file/route.ts` (serves raw `.eml` blobs) and other routes note where RBAC will go once auth exists.

## Database schema & migrations

Schema is defined by numbered SQL files in `scripts/` (`001-setup-archive-schema.sql`, `002-add-ai-metadata.sql`). There is **no migration runner** — these are applied manually against the Postgres instance. Core tables: `messages`, `attachments`, `flags`, `cases`, `case_messages`, `audit_log`. Full-text search uses a GIN `to_tsvector` index over subject+body+sender (see `searchMessages`). When changing the schema, add a new numbered script rather than editing an existing one, and keep `lib/types.ts` interfaces and the SQL `CHECK` constraint enums in sync.

## Conventions

- Path alias `@/*` maps to the repo root (e.g. `@/lib/queries`, `@/components/ui/button`).
- Shared enums/interfaces and presentation helpers (`riskBand`, `FLAG_REASON_LABELS`) live in `lib/types.ts`; date/formatting helpers in `lib/ui.ts`.
- Console logs from generated code are prefixed `[v0]`.
- Raw message files (`.eml`) and attachments are stored in a **private** Vercel Blob store and served through `app/api/file/route.ts` (with ETag/304 handling), never linked directly.
