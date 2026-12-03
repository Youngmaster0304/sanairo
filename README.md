# Sanairo

A focus-first social app — post, discover communities and courses, run focus sessions with a timer, play brain games, and build habits. Built as a React web app wrapped by Capacitor for Android, with a fully serverless Supabase backend.

**Status:** every advertised feature is implemented and verified end-to-end against a local Supabase stack. Debug APK builds successfully. See [Roadmap & known blockers](#roadmap--known-blockers) for what still needs external credentials.

---

## Features

| Area | What works |
|---|---|
| **Auth** | Email/password sign-up & sign-in, session persistence, profile auto-creation from metadata, onboarding (interests + goal saved to profile). Google OAuth is wired but disabled until credentials are supplied. |
| **Feed** | Create posts (text + image/video upload), like with optimistic UI, comment, counter columns maintained by DB triggers, cold-start feed for users with zero follows. |
| **Discover** | Join/leave communities, RSVP to events, browse courses and open lessons with completion tracking. Premium purchase gate exists but payments are intentionally hidden at launch. |
| **Focus** | Focus timer persists sessions, 90-day streak + daily stats, real 7-day weekly habit chart with week-over-week trend, 3 brain games (memory / math / reaction) with anti-cheat score submission and leaderboards. |
| **Notifications** | In-app notification center fed by DB triggers (likes, comments, follows), mark-as-read, grouped tabs. |
| **Profile** | Avatar upload (tap avatar), posts filtered by author, stats from `focus_sessions`, logout. |
| **Habit nudges** | After 10 min of passive browsing a nudge modal appears (paused while a timer runs); responses and dismissals are recorded by the `habit-engine` function with 30-min dedupe. |
| **Media storage** | Three-tier: Cloudinary (signed upload) → Cloudflare R2 (presigned PUT) → Supabase Storage fallback — uploads never break. |

---

## Tech stack

- **Client:** React 18 · TypeScript · Vite · Tailwind CSS · Zustand (UI state) · TanStack Query (server state) · lucide-react
- **Mobile:** Capacitor 8 (Android) — web bundle runs in a native WebView
- **Backend:** Supabase — Postgres 17 + RLS, Auth, Storage, Realtime, Edge Functions (Deno)
- **Media:** Cloudflare R2 (zero-egress object storage, optional) with Supabase Storage fallback
- **Architecture:** no traditional server — RLS on every table, Edge Functions for privileged logic, DB triggers for counters and notification fan-out

Full scale-out design (feed ranking stages, replicas, fan-out, observability): [`docs/system-design.md`](docs/system-design.md).

---

## Prerequisites

- Node.js 18+ and npm
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npm i -g supabase`)
- Docker Desktop (runs the local Supabase stack)
- For Android builds: Android Studio / Android SDK + JDK 17

---

## Quick start (local development)

```bash
git clone https://github.com/Youngmaster0304/sanairo.git
cd sanairo
npm install
```

### 1. Start the local backend

```bash
supabase start
```

This boots Kong (`http://127.0.0.1:54321`), Postgres (`54322`), Studio (`54323`), Mailpit (`54324`) and applies migrations + seed automatically (`supabase/config.toml` → `[db.seed]`).

Reset the database any time (re-applies migrations and seed):

```bash
supabase db reset
```

### 2. Environment files

Three committed env files, selected by Vite mode:

| File | Mode | Supabase target | Used by |
|---|---|---|---|
| `.env.local` | `development` (default) | `http://127.0.0.1:54321` (local stack) | `npm run dev` |
| `.env.android` | `android` | `http://10.0.2.2:54321` (emulator → host) | `npm run android:sync` |
| `.env.production` | `production` (default build) | `https://<ref>.supabase.co` (hosted) | `npm run build` |

Common shape:

```
VITE_SUPABASE_URL=<url>
VITE_SUPABASE_ANON_KEY=<anon key>        # public by design — RLS protects data
VITE_STORAGE_BACKEND=cloudinary          # or "r2" / "supabase"
```

The hosted anon key in `.env.production` is the **publishable** key for project `kmytntswmrctsxqwlscx`. Service-role keys are never put in any `.env*` file.

> **Footgun:** `dist/` is a shared build artifact. Always run `npm run android:sync` (it rebuilds with `.env.android` first). A bare `npx cap sync android` would copy whatever is currently in `dist/` — if that was a production build, the APK would silently point at the hosted project instead of the emulator.

### 3. Run the app

```bash
npm run dev        # web dev server
npm run lint       # tsc --noEmit type check
```

### 4. Demo accounts (seeded locally)

| Email | Password |
|---|---|
| `aarav@sanairo.dev` | `demo123456` |
| `priya@sanairo.dev` | `demo123456` |
| `rakesh@sanairo.dev` | `demo123456` |

Seeded with 5 posts, a follow mesh, communities, events, courses, brain games, and notifications.

---

## Edge Functions

Deployed locally with `supabase start`; for hosted: `supabase functions deploy <name>`.

| Function | Purpose | Auth |
|---|---|---|
| `feed-rank` | Assembles the personalized feed (follow graph + recency) | User JWT |
| `moderate-post` | Content moderation hook | Service role |
| `notify-dispatch` | Notification dispatch | Service role |
| `habit-engine` | Focus stats, nudge record/respond (30-min dedupe) | User JWT (scoped to caller) |
| `submit-game-score` | Anti-cheat validated score submission (per-game max caps) | User JWT |
| `subscription-webhook` | Razorpay/Stripe webhook (HMAC verification, idempotency) | None (webhook) |
| `r2-upload-url` | Mints 5-min SigV4 presigned PUT URLs for Cloudflare R2 | User JWT |
| `cloudinary-sign` | Mints SHA-1 upload signatures for Cloudinary | User JWT |

> **Local gotcha:** functions that read secrets from `supabase/.env` (currently `r2-upload-url`, `cloudinary-sign`) do **not** get them from `supabase start`. Run
> `supabase functions serve --env-file supabase/.env`
> in a separate terminal when testing R2/Cloudinary locally.

---

## Media storage (Cloudinary / R2 + fallback)

`src/lib/storage.ts` picks the backend from `VITE_STORAGE_BACKEND`:

- **`cloudinary`** (current) — asks `cloudinary-sign` for a SHA-1 signature, POSTs the file straight to Cloudinary's upload API. CDN-served reads; the API secret never leaves the server. If the function answers *not configured* or the transfer fails, it **falls back to Supabase Storage automatically**.
- **`r2`** — asks `r2-upload-url` for a presigned PUT, uploads straight to Cloudflare R2 (CDN reads, zero egress). Same automatic fallback.
- **`supabase`** — direct uploads to Supabase Storage buckets (`avatars`, `post-media`, `course-content`), RLS-scoped writes (`folder[1] = auth.uid()`).

To enable Cloudinary (no credit card — Free plan, 25 credits/month):

1. Create a free account at `console.cloudinary.com`.
2. Copy `Cloud name` + `API key` from the dashboard; reveal `API secret` under Settings → API Keys.
3. Put them in `supabase/.env` as `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
4. Set `VITE_STORAGE_BACKEND=cloudinary` in `.env.local` / `.env.android` (already set) and rebuild.

To enable R2 instead:

1. Create an R2 API token (Object Read & Write) in the Cloudflare dashboard and a bucket.
2. Fill in `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE` in `supabase/.env`.
3. Add a CORS policy on the bucket (methods `PUT`/`HEAD`, header `content-type`).
4. Set `VITE_STORAGE_BACKEND=r2` in `.env.local` / `.env.android` and rebuild.

---

## Android build (Capacitor)

```bash
npm run android:sync        # vite build (mode android) + cap sync android
cd android
.\gradlew.bat assembleDebug
```

Artifact: `android/app/build/outputs/apk/debug/app-debug.apk`

Notes:
- The Android build bakes in `http://10.0.2.2:54321` (the emulator's alias for the host machine) via `.env.android`.
- Debug-only cleartext HTTP is allowed in `android/app/src/debug/AndroidManifest.xml`; the release variant is unaffected.
- `android/local.properties` points Gradle at your SDK (`sdk.dir=...`) — recreate it if missing.
- Release AAB requires your own signing keystore (not included).

---

## Project structure

```
sanairo/
├── src/
│   ├── components/        # UI by feature: auth, create, discover, explore, feed,
│   │                      # focus, notifications, onboarding, profile, reels, ui
│   ├── hooks/
│   │   └── useSupabase.ts # single data path — all React Query hooks
│   ├── stores/            # Zustand stores (UI state only)
│   ├── lib/               # supabase client, storage helpers, time utils
│   ├── constants/         # theme
│   └── types/             # shared TypeScript types
├── supabase/
│   ├── config.toml        # local stack config (project id, seed, function JWT flags)
│   ├── migrations/        # 001 schema · 002 buckets · 003 grants
│   ├── seed/seed.sql      # demo users, posts, courses, communities, games
│   ├── functions/         # 7 Edge Functions (+ _shared helpers)
│   └── .env.example       # R2 secrets template
├── docs/system-design.md  # staged scale design (targets: millions of users)
├── task_plan.md           # build plan, decisions (D1–D5), operational notes
├── BACKEND_README.md      # hosted Supabase deployment reference
└── android/               # Capacitor Android project
```

### Data-path convention (important)

- **Server state** (posts, follows, notifications, stats…) flows exclusively through React Query hooks in `src/hooks/useSupabase.ts`.
- **Zustand stores hold UI state only** (which tab is open, modal visibility, timer display).
- **Mocks were demoted, not deleted:** `MOCK_*` constants remain in `src/lib/supabase.ts` as fallbacks but no live code imports them.
- Sensitive writes go through Edge Functions with a verified JWT; everything else is guarded by RLS at the database level.

---

## Database

Migrations in `supabase/migrations/`:

| Migration | Purpose |
|---|---|
| `001_initial_schema.sql` | All tables, RLS policies, triggers (counters, profile auto-create, notification fan-out) |
| `002_storage_buckets.sql` | Storage buckets + object-level RLS (uid-scoped writes) |
| `003_grants.sql` | GRANTs — schema had RLS but zero grants, causing `42501` |

Tables: `profiles`, `posts`, `comments`, `likes`, `follows`, `feed_cache`, `focus_sessions`, `habit_interventions`, `courses`/`lessons`/`course_progress`, `brain_games`/`game_scores`, `communities`/`community_members`, `events`/`event_rsvps`, `subscriptions`, `notifications`, `moderation_queue`, monetization tables.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production web build |
| `npm run build:android` | Type-check + build with `.env.android` |
| `npm run android:sync` | Android build + `cap sync android` |
| `npm run lint` | `tsc --noEmit` (no emit, type check only) |
| `npm run preview` | Preview the production build |

---

## Verification status

Tested end-to-end against the local stack:

- ✅ **Auth** — signup → login → session restore → profile trigger
- ✅ **Feed** — post, like (count=1), comment (count=1), notification triggers (`comment`, `follow`)
- ✅ **Storage** — upload 200, public read 200, cross-user write 403, anonymous write denied, avatar upsert + delete
- ✅ **R2 path** — 401 unauthenticated, 400 invalid purpose/type/size, 200 presigned PUT (300 s TTL, SigV4, uid-scoped key), automatic fallback
- ✅ **Focus** — timer persists sessions, streak/stats derived from DB, 3 games submit via `submit-game-score` (saved/best/leaderboard)
- ✅ **Edge security** — `habit-engine` requires a caller-scoped JWT (401 without)
- ✅ **Lint** — `tsc --noEmit` clean
- ✅ **Android** — `assembleDebug` BUILD SUCCESSFUL

Manual steps remaining: on-screen walkthrough on an emulator/device, Google sign-in, release signing.

---

## Roadmap & known blockers

| Item | Status |
|---|---|
| Google sign-in | Code ready — needs OAuth `client_id`/`secret` (config `enabled = false` until then) |
| Cloudflare R2 | Code ready + E2E tested — needs real credentials in `supabase/.env` |
| Release AAB | Needs your Android signing keystore |
| Production Supabase | Local stack verified; swap env vars + `supabase db push` when ready |
| Payments | UI intentionally hidden at launch (no live payment flow without a real provider) |
| `post-media` DELETE policy | Not needed yet — the app has no media/post deletion feature |

---

## Docs

- [`docs/system-design.md`](docs/system-design.md) — architecture and staged scale plan
- [`task_plan.md`](task_plan.md) — build phases, decisions, operational runbook
- [`BACKEND_README.md`](BACKEND_README.md) — hosted Supabase deployment (migrations, function env vars, table reference)
- [`supabase/.env.example`](supabase/.env.example) — R2 credentials template

## License

All rights reserved (private project).
