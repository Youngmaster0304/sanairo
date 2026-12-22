# Sanairo — System Design for Millions of Users

Scope: sanairo-app (React + Capacitor) on Supabase. This document defines the target
architecture and the *staged* path to it — nothing is built before its stage's trigger.

---

## 1. Design principles

1. **Supabase-managed first.** Postgres, Auth, Realtime, Edge Functions are operated
   by Supabase; we do not run servers until a measured bottleneck forces it. Media bytes
   go to Cloudflare R2 (cheap, zero-egress, CDN) — see §7.
2. **Client never trusts itself.** Every write goes through RLS; every sensitive action goes
   through an Edge Function with a verified JWT.
3. **Scale by stage, not by guess.** Each capability below has a trigger (metric) that says
   when to turn it on. Before the trigger, the simpler path stays in place.
4. **Stateless clients.** The app must survive cold starts, flaky networks, and version skew:
   offline-tolerant queries (react-query), optimistic mutations, retry with backoff.

---

## 2. Architecture overview

```
                 ┌─────────────────────────────────────────────┐
                 │                Clients                       │
                 │  Web (Vite)      Android (Capacitor WebView)  │
                 └───────┬──────────────────────┬───────────────┘
                         │  HTTPS (JWT)         │
        ┌────────────────▼──────────────────────▼─────────────────┐
        │  Supabase Edge Runtime (Deno) — business logic gates     │
        │  feed-rank │ moderate-post │ notify-dispatch │           │
        │  habit-engine │ send-sms-msg91 │ subscription-webhook │     │
        │  r2-upload-url (presigned PUT → Cloudflare R2)           │
        └───┬──────────────┬──────────────┬──────────────┬────────┘
            │              │              │              │
   ┌────────▼──────┐ ┌─────▼──────┐ ┌─────▼──────┐ ┌─────▼───────┐
   │ Postgres 17   │ │ Auth       │ │ Storage    │ │ Realtime    │
   │ + RLS         │ │ (GoTrue)   │ │ (S3/CDN)   │ │ (broadcast) │
   │ + read        │ │ email +    │ │ buckets:   │ │ DM typing,  │
   │   replicas    │ │ Google     │ │ avatars,   │ │ notif push   │
   └───────────────┘ └────────────┘ │ post-media │ └─────────────┘
                                    └────────────┘
   External: PostHog (analytics) · FCM (push) · Razorpay/Stripe (payments)
   Client ── presigned PUT (r2-upload-url, 5-min TTL) ──▶ Cloudflare R2
   Client ◀── CDN public reads ── R2 custom domain / r2.dev (fallback: Supabase Storage)
```

## 3. Data model (already migrated in `001_initial_schema.sql`)

Core tables: `profiles`, `posts`, `comments`, `likes`, `follows`, `feed_cache`,
`focus_sessions`, `habit_interventions`, `courses`/`lessons`/`course_progress`,
`communities`/`community_members`, `events`/`event_rsvps`,
`subscriptions`, `notifications`, `moderation_queue`, monetization tables.

**Non-negotiable invariants**
- `profiles` extends `auth.users` via trigger (auto-create on signup).
- Counter columns (`like_count`, `comment_count`) maintained by triggers, never by client.
- RLS enabled on *every* table; anon = read public content only, authenticated = own rows + follows.
- Storage paths: `avatars/{uid}/…`, `post-media/{uid}/{uuid}.{ext}` — write-scoped by `bucket = … AND (storage.foldername(name))[1] = auth.uid()`.

## 4. Feed ranking at scale

- **Stage 1 (≤ ~100k DAU): pull model.** `feed-rank` Edge Function assembles the feed from
  the follow graph + recency, writes hot results into `feed_cache`. Simple, always correct.
- **Stage 2 (> trigger: feed p95 > 300ms): hybrid fan-out.** Fan-out on post insert for
  followings below 5k followers (direct `feed_cache` rows via queue); pull (ranking query)
  for celebrity accounts. This is the standard Twitter-model hybrid.
- **Stage 3 (trigger: > 1M DAU or DB CPU sustained > 70%):** dedicated ranking worker
  (pg_cron materialization every N minutes) + read replica for feed reads.

## 5. Scale stages & triggers

| Stage | Trigger | Additions |
|---|---|---|
| S0 Local dev | now | Docker Supabase, mocks removed, single data path |
| S1 Launch | 0 users → beta | Hosted Supabase **Pro**: PITR backups, 7-day logs, custom SMTP, CDN on storage |
| S2 Growth | > 10k MAU | Read replica (feed/profile reads), PgBouncer pooler in transaction mode, `pg_stat_statements` review + add indexes on `posts(author_id, created_at)`, `likes`, `feed_cache` |
| S3 Viral | > 100k DAU or feed p95 > 300ms | Hybrid fan-out (§4), Redis-equivalent caching at edge (Supabase API caching + CDN for public reads), rate limiting per user/IP on Edge Runtime |
| S4 Millions | > 1M DAU | Horizontal: multiple Edge function instances (already stateless), partitioned tables for `feed_cache`/`notifications` by time, message queue for fan-out (pg-based → managed queue), analytics pipeline offloaded to PostHog/warehouse, multi-region read replicas |

**Never do before the trigger:** self-managed Kubernetes, custom API servers, Kafka, sharding
by user. Each adds operational cost with no measurable benefit at that stage.

## 6. Auth & identity at scale

- Supabase Auth (GoTrue) handles sessions/refresh; client stores session in localStorage
  (web) / Capacitor Preferences (native) via official storage adapter.
- Email/password + Google OAuth (`auth.external.google` in config; credentials required).
- Rate limits enforced by Auth (`[auth.rate_limit]`: sign_in_sign_ups=30, email_sent=2) +
  per-IP limits at Edge Runtime in S2+.
- JWT expiry 3600s with refresh rotation (already configured).
- Account deletion/export flow required for Play Store compliance (add before launch).

## 7. Storage & media at scale

**Two-tier backend, selected by `VITE_STORAGE_BACKEND` (`supabase` | `r2`):**

- **Tier 1 — Cloudflare R2 (scale path).** `r2-upload-url` Edge Function authenticates the
  user, validates purpose/type/size, and returns a SigV4 presigned **PUT** URL
  (5-min TTL, region `auto`). The client uploads **directly to R2** — bytes never pass
  through Supabase — and reads are CDN-served with **zero egress fees**. R2 secrets live
  in `supabase/.env` locally / function secrets in hosted (`supabase secrets set …`,
  see `supabase/.env.example`).
- **Tier 2 — Supabase Storage (default + automatic fallback).** Same path convention,
  RLS-scoped writes. Used whenever `VITE_STORAGE_BACKEND=supabase`, R2 is unconfigured
  (function answers `503 { configured: false }`), or an R2 PUT fails — uploads never break.
- Object keys (both tiers): `avatars/{uid}/avatar.{ext}` (stable, overwritten),
  `post-media/{uid}/{uuid}.{ext}`, `course-content/{uid}/{uuid}.{ext}`.
- Upload path is **direct-to-storage from client with short-lived signed URLs** —
  never proxy bytes through Edge Functions (they have 50MB/timeout limits).
- Public reads: R2 custom domain / `r2.dev` (tier 1) or Supabase CDN (tier 2); media URLs are
  content-addressed (uuid) so cache never needs invalidation. Avatars bust cache with `?v=`.
- R2 bucket needs a CORS policy allowing the app origin, methods `PUT`/`HEAD`,
  header `content-type` (documented in `supabase/.env.example`).
- Transformations: images resized at upload (client-side canvas downscale to ≤ 2048px)
  to cut bandwidth — Stage S1, cheap and immediate.
- Video: keep ≤ 50MiB short-form; transcoding pipeline (Stage S3+) only if product adds long video.

## 8. Notifications at scale

- In-app notifications table + `notify-dispatch` function (exists).
- Push: FCM → Capacitor push plugin; token stored per device row on profile.
- Batch/dispatch cadence controlled by habit-engine nudge windows (no per-event spam).

## 9. Payments

- `subscription-webhook` verifies Razorpay/Stripe signatures (HMAC) — raw webhook, no auth.
- Webhook idempotency keyed on provider event id (must-have before real money flows).

## 10. Observability & ops

- **Errors:** client error boundary → Sentry (or Supabase log drains).
- **Analytics:** PostHog for product metrics (funnels, retention).
- **DB:** `pg_stat_statements` + Supabase dashboard query insights; alert on p95 feed latency.
- **Backups:** Pro plan PITR; verify restore quarterly.
- **CI:** GitHub Actions — `tsc` lint → vite build → migration lint (`supabase db lint`) →
  (S1+) preview Supabase branch per PR (Supabase branching feature).

## 11. App structure (client) — target shape

Mirrors the data path decision (one source of truth per concern):

```
src/
├── app/                  # App shell, providers (QueryClient, Auth listener), routing
├── features/             # domain modules (each: components + hooks + store slice)
│   ├── auth/             #   AuthScreens, useSession
│   ├── feed/             #   PostCard, comments, likes (react-query)
│   ├── discover/         #   communities, events, courses
│   ├── focus/            #   timer, habits
│   ├── create/           #   composer + media upload
│   ├── profile/          #   profile view/edit, avatar upload
│   └── notifications/
├── shared/               # ui/ (Button, Card, Modal…), lib/ (supabase client, upload),
│                         # types/, constants/ (theme)
└── stores/               # UI-only zustand state (tab, theme, modals) — NO domain data
```

Migration is incremental: existing `components/` folders move under `features/` as each
feature is wired to the real backend; nothing is deleted, only relocated/rewired.

## 12. Security checklist (pre-launch gate)

- [ ] RLS on every table (migration review)
- [ ] Storage write scoped to `auth.uid()` folders
- [ ] Secrets via env (`.env` never committed; Supabase secrets via dashboard)
- [ ] Webhook signature verification + idempotency
- [ ] No service-role key shipped in client bundle (grep dist/ before release)
- [ ] Rate limits on auth and expensive functions
- [ ] Account deletion + data export (Play Store policy)
- [ ] Privacy policy URL + data safety form

## 13. Social graph layer (GraphQL + Neo4j projection)

- **Source of truth remains Postgres** (`follows`, `profiles`, `user_blocks`,
  `user_mutes`, `user_restricts`). Nothing in this layer writes to base tables.
- **GraphQL (pg_graphql 1.6.3, schema `graphql`)**: exposes the existing tables
  plus three read-only, `security_invoker` views (`007_social_graph.sql`) so
  RLS still applies to the querying role:
  - `profileStatsCollection` (`ProfileStats`): `followers_count`,
    `following_count`, `connections_count` (mutual follows) per profile.
  - `connectionCollection` (`Connection`): one row per (user, mutual connection).
  - `followSuggestionCollection` (`FollowSuggestion`): second-degree suggestions
    ranked by mutual count, excluding blocked/muted/restricted accounts.
  - Endpoint: `POST /graphql/v1` (apikey + user JWT). Filter fields use
    snake_case (`filter: { user_id: { eq: "<uuid>" } }`).
- **Neo4j Aura projection (`graph-sync` Edge Function)**: service_role JWT required;
  full snapshot rebuild of the `:SanairoUser` subgraph (`FOLLOWS`, `BLOCKS`,
  `MUTES`, `RESTRICTS`) from Postgres. Gated on `NEO4J_URI` + `NEO4J_PASSWORD`
  secrets; returns `501 { configured: false, missing: [...] }` and changes
  nothing until both are set. Optional `NEO4J_USERNAME`, `NEO4J_DATABASE`,
  `GRAPH_SYNC_SECRET`.
- **Automatic sync**: `pg_cron` job `graph-sync-every-5-min` (`*/5 * * * *`)
  calls `net.http_post` -> `graph-sync`, authenticating with the service_role
  JWT stored in Supabase Vault as `graph_sync_service_key`. Applied by
  `scripts/setup-graph-sync-cron.cjs`; disable with
  `select cron.unschedule('graph-sync-every-5-min')`.
- **Apache AGE**: not available on hosted Supabase Postgres (attempt returns
  `extension "age" is not available`); pg_graphql + views cover the graph
  queries in-database.
- **Follow requests + private accounts** (`011_follow_requests.sql`): `profiles.is_private`
  hides an account's posts/stories from non-followers via RLS. `follow_requests`
  holds pending requests (RLS: requester/target only). `request_follow(target)`
  follows public accounts immediately and files a request for private ones;
  `accept_follow_request(requester)` / `decline_follow_request(requester)` are
  target-only SECURITY DEFINER RPCs. New `follow_request` notification type +
  trigger. UI: "Private account" switch in Edit profile, "Requested" button on
  public profiles, Follow-requests row on own profile, Accept/Decline actions in
  Notifications -> Social.
- **Database hygiene** (`009_db_hygiene.sql`, `010_rls_initplan.sql`):
  pinned `search_path = ''` on trigger/helper functions, revoked API EXECUTE on
  internal trigger functions, covering indexes on every foreign key, `pg_net`
  installed in `extensions`, and all RLS policies rewritten to
  `(select auth.uid())` so auth is evaluated once per statement. Apply with
  `node scripts/apply-migration.cjs <file>`.
- **Neo4j projection scope**: follows/blocks/mutes/restricts only; pending
  `follow_requests` stay Postgres-only until accepted.
