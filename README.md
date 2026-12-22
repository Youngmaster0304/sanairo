# Sanairo

A focus-first social app — post, discover communities and courses, run focus sessions with a timer, and build habits. Built as a React web app wrapped by Capacitor for Android, with a fully serverless Supabase backend.

**Status:** every advertised feature is implemented and verified end-to-end against a local Supabase stack. Debug APK builds successfully. See [Roadmap & known blockers](#roadmap--known-blockers) for what still needs external credentials.

---

## Features

| Area | What works |
|---|---|
| **Auth** | Email/password sign-up & sign-in, session persistence, profile auto-creation from metadata, onboarding (interests + goal saved to profile). Google OAuth is wired but disabled until credentials are supplied. |
| **Feed** | Create posts (text + image/video upload), like with optimistic UI, comment, counter columns maintained by DB triggers, cold-start feed for users with zero follows. |
| **Discover** | Join/leave communities, RSVP to events, browse courses and open lessons with completion tracking. Premium purchase gate exists but payments are intentionally hidden at launch. |
| **Focus** | Focus timer persists sessions, 90-day streak + daily stats, real 7-day weekly habit chart with week-over-week trend. |
| **Notifications** | In-app notification center fed by DB triggers (likes, comments, follows), mark-as-read, grouped tabs. |
| **Profile** | Avatar upload (tap avatar), posts filtered by author, stats from `focus_sessions`, logout. |
| **Habit nudges** | After 10 min of passive browsing a nudge modal appears (paused while a timer runs); responses and dismissals are recorded by the `habit-engine` function with 30-min dedupe. |
| **Media storage** | Cloudinary (signed upload → restricted unsigned preset → Supabase Storage fallback); Cloudflare R2 presigned PUT also supported. Uploads never break. |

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

Four committed env files, selected by Vite mode:

| File | Mode | Supabase target | Used by |
|---|---|---|---|
| `.env.local` | `development` (default) | `http://127.0.0.1:54321` (local stack) | `npm run dev` |
| `.env.android` | `android` | `http://10.0.2.2:54321` (emulator → host) | `npm run android:sync` |
| `.env.androidprod` | `androidprod` | `https://kmytntswmrctsxqwlscx.supabase.co` (hosted) | `npm run android:sync:prod` |
| `.env.production` | `production` (default build) | `https://kmytntswmrctsxqwlscx.supabase.co` (hosted) | `npm run build` |

Common shape:

```
VITE_SUPABASE_URL=<url>
VITE_SUPABASE_ANON_KEY=<anon key>        # public by design — RLS protects data
VITE_STORAGE_BACKEND=cloudinary          # or "r2" / "supabase"
```

Production project: **`kmytntswmrctsxqwlscx`** (ap-southeast-1). The anon key in `.env.production` / `.env.androidprod` is the **publishable** key for it. Service-role keys are never put in any `.env*` file.

> **Footgun:** `dist/` is a shared build artifact. Always run `npm run android:sync` / `android:sync:prod` (each rebuilds first). A bare `npx cap sync android` copies whatever is currently in `dist/` — a stale production build would silently ship the wrong backend.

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

Seeded with 5 posts, a follow mesh, communities, events, courses, and notifications.

---

## Edge Functions

Deployed locally with `supabase start`; for hosted: `supabase functions deploy <name>`.

| Function | Purpose | Auth |
|---|---|---|
| `feed-rank` | Assembles the personalized feed (follow graph + recency) | User JWT |
| `moderate-post` | Content moderation hook | Service role |
| `notify-dispatch` | Notification dispatch | Service role |
| `habit-engine` | Focus stats, nudge record/respond (30-min dedupe) | User JWT (scoped to caller) |
| `send-sms-msg91` | Send SMS Hook → MSG91 OTP delivery | Webhook (Standard Webhooks signature) |
| `subscription-webhook` | Razorpay/Stripe webhook (HMAC verification, idempotency) | None (webhook) |
| `r2-upload-url` | Mints 5-min SigV4 presigned PUT URLs for Cloudflare R2 | User JWT |
| `cloudinary-sign` | Mints SHA-1 upload signatures for Cloudinary | User JWT |

> **Local gotcha:** functions that read secrets from `supabase/.env` (currently `r2-upload-url`, `cloudinary-sign`) do **not** get them from `supabase start`. Run
> `supabase functions serve --env-file supabase/.env`
> in a separate terminal when testing R2/Cloudinary locally.

---

## Media storage (Cloudinary / R2 + fallback)

`src/lib/storage.ts` picks the backend from `VITE_STORAGE_BACKEND`:

- **`cloudinary`** (current) — chain per upload, first success wins:
  1. `cloudinary-sign` Edge Function mints a SHA-1 signature → **signed upload** (API secret stays server-side; `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` are set on kmytntswmrctsxqwlscx; verified against live app). **Production currently uses this tier** (folder `sanairo/post-media` / `sanairo/avatars`, cloud `wh7rjm86`).
  2. **Restricted unsigned upload preset** (`VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_PRESET_POST`, `VITE_CLOUDINARY_PRESET_AVATAR`) — cloud name + preset name are public; restrictions (locked folder, allowed formats `jpg/jpeg/png/webp/gif/mp4/mov`, 20 MB cap, unique filenames) are enforced server-side in the preset. No secrets in the client. **Active fallback** (presets `sanairo_posts_u`, `sanairo_avatars_u` on cloud `wh7rjm86`; unsigned uses locked `sanairo/posts` / `sanairo/avatars`, not `sanairo/post-media`).
  3. **Supabase Storage fallback** (`avatars`, `post-media`, `course-content`, RLS-scoped, `folder[1] = auth.uid()`) so uploads never break.
  CDN-served reads in all Cloudinary cases.
- **`r2`** — asks `r2-upload-url` for a presigned PUT, uploads straight to Cloudflare R2 (CDN reads, zero egress). Same automatic fallback.
- **`supabase`** — direct uploads to Supabase Storage buckets (`avatars`, `post-media`, `course-content`), RLS-scoped writes (`folder[1] = auth.uid()`).

To enable Cloudinary (no credit card — Free plan):

**Path A — unsigned preset (no secrets; what production uses):**

1. Create a free account at `console.cloudinary.com`; note the `Cloud name`.
2. Create an unsigned upload preset (Settings → Upload → Upload presets → unsigned): lock `folder`, restrict `allowed_formats`, set `max_file_size`, `unique_filename`. Repeat per purpose or reuse one (e.g. `sanairo_posts_u`, `sanairo_avatars_u`).
3. Set `VITE_STORAGE_BACKEND=cloudinary`, `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_PRESET_POST`, `VITE_CLOUDINARY_PRESET_AVATAR` in `.env.production` / `.env.androidprod` (and `.env.local` / `.env.android` for local) and rebuild. No API key/secret anywhere in the client.

**Path B — signed uploads (recommended for a real launch; tighter control):**

1. Same account; copy `Cloud name` + `API key`; reveal `API secret` under Settings → API Keys.
2. Add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` as **Edge Function secrets** on `cloudinary-sign` (dashboard → Edge Functions → secrets, or `supabase secrets set …`; scopes permitting).
3. Keep `VITE_STORAGE_BACKEND=cloudinary`; rebuild. `cloudinary-sign` answers *configured*; anything failing falls through to unsigned → Supabase.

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
| `003_direct_messages.sql` | DM conversations, participants, messages + RPCs |
| `004_content_moderation.sql`, `005_review_hold.sql` | Moderation queue, content warnings, pending-review hold |
| `006_stories_comment_engagement.sql` | Stories / story views, comment likes + replies, saves |
| `007_social_graph.sql` | `pg_graphql` + read-only graph views (stats, connections, suggestions) |
| `009_db_hygiene.sql` | Function `search_path` pinning, EXECUTE revokes, covering FK indexes |
| `010_rls_initplan.sql` | RLS policies rewritten to `(select auth.uid())` (evaluated once per statement) |
| `011_follow_requests.sql` | Private accounts, `follow_requests` table/RLS, request-follow/accept/decline RPCs |

`node scripts/apply-migration.cjs supabase/migrations/<file>.sql` applies one
migration to the hosted project via the Management API
(`SUPABASE_ACCESS_TOKEN` required).

Tables: `profiles`, `posts`, `comments`, `likes`, `follows`, `feed_cache`, `focus_sessions`, `habit_interventions`, `courses`/`lessons`/`course_progress`, `communities`/`community_members`, `events`/`event_rsvps`, `subscriptions`, `notifications`, `moderation_queue`, monetization tables.

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production web build |
| `npm run build:android` | Type-check + build with `.env.android` |
| `npm run build:androidprod` | Type-check + build with `.env.androidprod` (hosted backend) |
| `npm run android:sync` | Android build (emulator backend) + `cap sync android` |
| `npm run android:sync:prod` | Android build (hosted backend) + `cap sync android` |
| `npm run lint` | `tsc --noEmit` (no emit, type check only) |
| `npm run preview` | Preview the production build |

---

## Production deployment

| Piece | Where |
|---|---|
| Database + Auth + Storage | Supabase project `kmytntswmrctsxqwlscx` (ap-southeast-1) |
| Edge Functions | 8 functions, same project (`feed-rank`, `habit-engine`, `cloudinary-sign`, `r2-upload-url`, `moderate-post`, `notify-dispatch`, `subscription-webhook`, `send-sms-msg91`) |
| Web app | GitHub Pages — **https://youngmaster0304.github.io/sanairo/** (built from `gh-pages` branch, `--base=/sanairo/`) |
| Android APK | `npm run android:sync:prod` → `android/app/build/outputs/apk/debug/app-debug.apk` |

Redeploy the web app:

```bash
npx vite build --base=/sanairo/
# copy dist/ to a clean worktree, add .nojekyll + 404.html (copy of index.html),
# then force-push to the gh-pages branch
```

---

## Verification status

Tested end-to-end against **production** (`kmytntswmrctsxqwlscx`, repointed 2026-12-08 — `20/20` checks passed; earlier `24/24`, `7/7` on `gisnyjwrxpiqhrcnryqn`, same suites). Phone verified via test OTP. Earlier `24/24` suite results:

- ✅ **Auth** — admin create → login → profile trigger → profile update
- ✅ **Feed** — post → `feed-rank` edge function returns it → like (count=1) → comment (count=1)
- ✅ **Social** — follow → notifications (`like`, `comment`, `follow`) fanned out
- ✅ **Focus** — `habit-engine` stats; focus session persistence; weekly chart
- ✅ **Storage** — `post-media` upload 200, cross-user write 400/403, anon insert 401
- ✅ **Project repoint (2026-12-08)** — production backend `kmytntswmrctsxqwlscx`; `post-media` `FOR ALL` RLS re-applied; phone-aware + Google-metadata-aware `handle_new_user`; `send-sms-msg91` deployed (`verify_jwt=false`); repo env `.env.production` / `.env.androidprod` + Pages + APK repointed. Regression `20/20`.
- ✅ **Phone OTP** — Supabase test number + fixed code → `signInWithOtp` + `verifyOtp` → session + auto profile; **app phone-number + code screens** on live Pages verified; `external_phone_enabled`, `sms_otp_length=6`, `sms_otp_exp=60`, `sms_max_frequency=5`; **test OTP removed + test users deleted**. Real SMS pending MSG91 keys.
- ✅ **Send SMS Hook (MSG91)** — Standard Webhooks **signature verified** (valid accepted, invalid → 401); payload extraction; phone normalization; MSG91 `/api/v5/otp` request construction; error mapping. Pending real `MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID`.
- ✅ **Google** — app button + `signInWithOAuth('google')` + `redirectTo` → `{origin}{BASE_URL}` (`/sanairo/`); server `site_url` + allowlist; currently blocked only by `Unsupported provider: provider is not enabled`. Pending Google `client_id`/`secret`.
- ✅ **Cloudinary (production, 2026-12-07 / re-verified 2026-12-08 on kmytntswmrctsxqwlscx)** — real app upload from the composer; chain **signed → unsigned preset → Supabase** verified; `cloudinary-sign` `configured=true`, signed upload to `sanairo/post-media`, `cloudinary-sign`-503 → unsigned `sanairo/posts` → Supabase paths all work; post + Cloudinary asset + test data cleaned up.
- ✅ **Catalogs** — courses, communities, events readable
- ✅ **Edge security** — `cloudinary-sign` / `r2-upload-url` / `habit-engine` reject missing JWTs
- ✅ **Web UI** — login screen renders on the live Pages URL (headless screenshot)
- ✅ **Lint** — `tsc --noEmit` clean
- ✅ **Android** — `assembleDebug` BUILD SUCCESSFUL, APK verified to contain the hosted URL

Local stack results (earlier): signup/login/session restore, R2 signing E2E, Cloudinary signing E2E (signature independently recomputed), habit nudge, demo accounts.

Manual steps remaining: Google OAuth client id/secret, MSG91 auth key + approved template, Android Google deep-link setup, release signing.

---

## Roadmap & known blockers

| Item | Status |
|---|---|
| Google sign-in | App + `site_url`/allowlist ready on kmytntswmrctsxqwlscx; **waiting on Google OAuth `client_id` + `client_secret`** to set `external_google`. Google Cloud redirect URI: `https://kmytntswmrctsxqwlscx.supabase.co/auth/v1/callback`. Android also needs an Android OAuth client + matching `external_google_additional_client_ids`. Native flow scaffolded (Capacitor Browser + `appUrlOpen`, PKCE exchange, `com.sanairo.app://auth-callback`, manifest `singleTask` + `VIEW/BROWSABLE` intent filter); **not runtime-tested** until provider keys exist |
| Phone auth | **Enabled + app implemented + verified via Supabase test OTP.** `external_phone_enabled`, Send SMS Hook → `send-sms-msg91` (MSG91); waiting on **MSG91 `MSG91_AUTH_KEY` + `MSG91_TEMPLATE_ID`**; hook secret `SEND_SMS_HOOK_SECRET` generated + saved server-side. Template must contain `##OTP##`; in India register `senderId`, `dltTemplateId`, and an approved DLT template. Supabase `sms_otp_length=6` passed as MSG91 `otp_length`. |
| Supabase auth URL config | **Set** on kmytntswmrctsxqwlscx: Site URL → Pages URL, allowlist incl. `/sanairo/`, localhost, Capacitor schemes. **Email confirmation is still ON**; the project rejects `@sanairo.dev`. SMS/Google/Phone configured separately |
| Cloudinary secrets (hosted) | **`CLOUDINARY_CLOUD_NAME` + `CLOUDINARY_API_KEY` + `CLOUDINARY_API_SECRET` set on kmytntswmrctsxqwlscx; signed uploads verified in production** (cloud `wh7rjm86`, folder `sanairo/post-media`, signature + upload + cleanup). Restricted unsigned preset (`sanairo_posts_u` / `sanairo_avatars_u`) + Supabase remain as fallbacks |
| Release AAB | Needs your Android signing keystore |
| Payments | UI intentionally hidden at launch (no live payment flow without a real provider) |

---

## Docs

- [`docs/system-design.md`](docs/system-design.md) — architecture and staged scale plan
- [`task_plan.md`](task_plan.md) — build phases, decisions, operational runbook
- [`BACKEND_README.md`](BACKEND_README.md) — hosted Supabase deployment (migrations, function env vars, table reference)
- [`supabase/.env.example`](supabase/.env.example) — R2 credentials template

## License

All rights reserved (private project).
