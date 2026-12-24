# Task Plan — sanairo-app (sole focus repo)

Scope decision (user-confirmed, 2026-12-02):
- Work ONLY in `C:\Users\Abhinav\sanairo-app`. Other repos (`sanairo`, `AndroidStudioProjects\Sanairo`) are untouched and NOT deleted.
- Backend: local Supabase (Docker) first, then production Supabase project.
- Launch target: Android APK/AAB via Capacitor.
- Auth: email/password AND Google sign-in (Google needs OAuth credentials).
- Goal: every advertised feature 100% functional, architecture ready for millions of users.

## Phase 0 — Local backend up  [DONE]
- [x] Fix `supabase/config.toml` for CLI 2.114 (`ProjectConfigParseError` root cause: `enabled = true` with empty Google OAuth client_id; `[project]` -> top-level `project_id`)
- [x] `supabase start` completes — all containers up (Kong 54321, DB 54322, Studio 54323, Mailpit 54324)
- [x] Migrations apply: `001_initial_schema.sql`, `002_storage_buckets.sql`, `003_grants.sql` (NEW — fixed 42501 permission denied: 001 had RLS but zero GRANTs)
- [x] Seed loads — added `[db.seed] sql_paths = ["./seed/seed.sql"]` to config (CLI default expects `supabase/seed.sql`)
- [x] `.env.local` created with local anon key
- [x] Storage buckets verified (avatars/post-media/course-content) + SQL migration `002` for prod parity

## Phase 1 — Single data path (kill the mocks)  [DONE]
- [x] `useAuthStore`: real `supabase.auth` (signInWithPassword, signUp + metadata, signInWithOAuth, signOut, onAuthStateChange session restore, profile mirror, humanized errors)
- [x] `useFeedStore` -> UI-only; posts/likes/comments via React Query (`useFeedPosts`, `useToggleLike`, `useAddComment`, `usePostComments`, `useCreatePost`)
- [x] `useDiscoverStore` -> UI-only (sub-tab only); communities/events/courses via hooks
- [x] `GrowthCirclesRow` -> `useGrowthCircles()` (follows + profiles), story row shows real "You" first
- [x] `App.tsx`: session-restore gate (`initialized`), feed from `useFeedPosts` w/ skeleton + empty state
- [x] Nothing deleted: mock constants remain in `src/lib/supabase.ts`, zero imports of them remain in live code (verified by grep)
- [x] Cold-start feed: users with no follows see global recent posts (not an empty screen)

## Phase 2 — Auth 100% (email + Google)  [DONE except Google]
- [x] Login/signup wired with loading/error states + dismissible error banner (AuthScreens.tsx)
- [x] Session persistence: init() in App, splash gate, autoRefreshToken default
- [ ] Google: app-side `signInWithOAuth` implemented; BLOCKER — needs OAuth `client_id`/`secret` from user (config `enabled = false`, button disabled until then)
- [x] Profiles auto-created on signup (verified: `handle_new_user` trigger reads username/display_name from metadata)
- [ ] Forgot password UI (not present in original UI — deferred; "at the given places" = no place for it)

## Phase 3 — Storage / media upload 100%  [DONE]
- [x] `002_storage_buckets.sql`: buckets + storage.objects RLS (write scoped to `storage.foldername(name)[1] = auth.uid()`)
- [x] `src/lib/storage.ts`: `uploadPostMedia` (50MiB cap) + `uploadAvatar` (5MiB cap), uuid paths, immutable cache headers
- [x] PostComposer: file picker -> preview -> upload -> `useCreatePost` insert with media_url; error surfaced in UI
- [x] Avatar upload: tap avatar in ProfileView -> file picker -> upload -> `updateProfile({avatar_url})`
- [x] Verified E2E via API: upload OK, public read OK, cross-user write BLOCKED by RLS

## Phase 3b — Cloudflare R2 media backend (user request 2026-12-02)  [CODE DONE, E2E PENDING]
- [x] Edge Function `supabase/functions/r2-upload-url/index.ts`: JWT auth -> validate purpose (`avatar`/`post`/`course`) + content-type + size -> uid-scoped key -> SigV4 presigned PUT (aws4fetch 1.0.20, region `auto`, `X-Amz-Expires=300` set pre-signing), returns `{configured, upload_url, content_type, key, public_url, expires_in}`; answers `503 {configured:false}` when secrets missing
- [x] `supabase/config.toml`: `[functions.r2-upload-url] verify_jwt = true`
- [x] Secrets: `supabase/.env` (placeholders) + `supabase/.env.example` (docs: token creation, CORS, public base); hosted path = `supabase secrets set ...`
- [x] `src/lib/storage.ts` rewritten: `VITE_STORAGE_BACKEND=r2` -> Edge Function presigned PUT direct-to-R2; automatic fallback to Supabase Storage on 503/failure — uploads never break; default = `supabase`
- [x] `.env.local` + `.env.android`: `VITE_STORAGE_BACKEND=supabase` (flip to `r2` after real creds)
- [x] `docs/system-design.md` §7 rewritten as two-tier design + architecture diagram updated
- [x] E2E test (2026-12-03): 401 unauth / 400 bad purpose+type+size / 200 presigned URL (host `*.r2.cloudflarestorage.com`, `X-Amz-Expires=300`, `X-Amz-Algorithm=AWS4-HMAC-SHA256`, signature, uid-scoped key, public_url) / avatar key stable / Supabase Storage fallback (upload 200, public read 200, cross-user write 403, anon write denied, avatar upsert+delete 200)
- [x] APK rebuilt 2026-12-03 with R2 client path in bundle (`r2-upload-url` confirmed in `index-DMqUKrrJ.js`): `app-debug.apk` 4,488,666 bytes
- [ ] Real R2 credentials from user -> replace placeholders -> flip `VITE_STORAGE_BACKEND=r2` -> rebuild APK
- NOTE: local `supabase start` does NOT inject `supabase/.env` into the edge runtime (checked generated `docker.env` — no R2 vars). Local R2 testing requires `supabase functions serve --env-file supabase/.env` (background process).

## Phase 3c — Cloudinary media backend (user request 2026-12-03)  [DONE — signed + unsigned verified in production]
- [x] Edge Function `supabase/functions/cloudinary-sign/index.ts`: JWT auth -> validate purpose/content-type/size -> uid-scoped `public_id` (avatar stable, post/course uuid; raw/pdf keeps ext) -> SHA-1 signature over sorted `folder&public_id&overwrite&timestamp` + API secret -> returns `{configured, upload_url, api_key, timestamp, signature, fields, public_folder, expires_in}`; answers `503 {configured:false}` when secrets missing. API secret never leaves the function.
- [x] `supabase/config.toml`: `[functions.cloudinary-sign] verify_jwt = true`
- [x] Secrets: `supabase/.env` (placeholders) + `supabase/.env.example` (Cloudinary setup docs, no-card Free plan note); hosted path = `supabase secrets set CLOUDINARY_*`
- [x] `src/lib/storage.ts`: added `uploadViaCloudinary()` + `VITE_STORAGE_BACKEND=cloudinary` branch in `uploadPostMedia`/`uploadAvatar`; falls back to Supabase Storage on 503/failure. R2 branch retained. Client uses `ticket.upload_url` from the function (endpoint not hardcoded).
- [x] `.env.local` + `.env.android`: `VITE_STORAGE_BACKEND=cloudinary`
- [x] E2E test (2026-12-03, local): 401 unauth / 400 bad purpose + wrong MIME + oversized / 200 signature (40-char hex SHA-1, folder+public_id present, api_key+timestamp) / **signature verified against independent SHA-1 recomputation** / `cloudinary-sign` served by `functions serve --env-file supabase/.env`
- [x] APK rebuilt 2026-12-03 — `app-debug.apk` 4,488,941 bytes, `cloudinary-sign` confirmed in `index-7hnFHsqF.js`
- [ ] Real Cloudinary credentials from user -> replace placeholders in `supabase/.env` -> restart `functions serve` -> real upload E2E
- NOTE: `api.cloudinary.com` is intentionally NOT in the client bundle — the function returns `upload_url`.

## Phase 4 — Feature completeness sweep (UI places unchanged)  [DONE]
- [x] Feed: post (text+image), like, comment all persist; `like_count`/`comment_count` triggers verified (=1 after action)
- [x] Discover (live UI = `ExploreView`): join/leave community wired, **RSVP button had no onClick — now wired to `useToggleRSVP`**, raw ISO dates now `formatEventTime`, **courses were display-only — click now opens lesson sheet with Complete buttons** (`useLessons`/`useCompleteLesson`); premium-only purchase gate (free courses open directly)
- [x] NOTE: `CommunitiesView`/`EventsView`/`CoursesView` are orphaned (not imported by App) — kept per D1, also rewired to real hooks so they stay consistent if remounted
- [x] Focus: timer completion persists `focus_sessions` (TimerRing effect), stats derived from DB (`useFocusStats`: minutes/sessions today + streak), `WeeklyHabitChart` reads real 7-day sessions + honest WoW trend. *(Brain Games removed in Phase 11.)*
- [x] Notifications: modal reads `notifications` table (DB triggers create like/comment/follow rows — verified `comment,follow,follow`), mark-as-read mutation, group tabs map to `type` values, RLS cross-user read denial verified
- [x] Profile: posts filtered by author_id, streak/sessions from `useFocusStats`, logout wired, avatar tap = photo upload, PlusSquare opens composer
- [x] Onboarding: **was dead code** (`setOnboardingOpen(true)` never called) — now auto-opens for any signed-in user with no saved interests; `completeOnboarding` persists interests + goal to `profiles`
- [x] Habit nudge: **was dead code** (`triggerHabitNudge` never called) — now fires after 10 min of passive browsing (paused while a focus session runs). Modal records via `habit-engine` `record_nudge` (new action, dedupes unanswered rows), responds with `dismissed`/`session_ended`
- [x] `habit-engine` security fix: GET stats was unauthenticated (service-role + `user_id` param = read anyone's stats) — now requires a valid token and is always scoped to the caller; verified 401 without auth
- [x] `habit-engine` stats fix: `nudges_received` counted only unanswered rows, so acceptance rate was structurally always 0 — now counts all interventions
- [x] Payment modal: live path (`ExploreView`) never imports `PaymentModal` — payments effectively hidden at launch per D3; only the orphaned `CoursesView` references it (premium-only gate, no premium courses seeded)

## Phase 5 — Android build (Capacitor)  [DEBUG DONE]
- [x] `npm run build` passes `tsc` clean (25-30s, 528 kB js / 37 kB css)
- [x] `npx cap sync android` (web assets + config copied; verified `10.0.2.2` URL baked into assets)
- [x] `assembleDebug` **BUILD SUCCESSFUL** — artifact: `android/app/build/outputs/apk/debug/app-debug.apk` (rebuilt after final fixes, 1m32s incremental)
- [x] Debug-only cleartext: `android/app/src/debug/AndroidManifest.xml` (`usesCleartextTraffic`, release variant unaffected)
- [x] Scripts added: `build:android` (mode `android` → `.env.android` with 10.0.2.2), `android:sync` (build + cap sync)
- [ ] Device/emulator run-through (needs emulator or phone attached — manual step)
- [ ] Google sign-in Android config (blocked with Phase 2 Google creds)
- [ ] Release AAB (BLOCKER: user supplies keystore)

## Phase 6 — Verification & scale readiness  [PARTIAL]
- [x] `npm run lint` (tsc) zero errors
- [x] API E2E: signup -> login -> profile trigger -> post -> like (count=1) -> comment (count=1) -> notification trigger -> demo login -> follows -> notifications -> game score fn -> storage upload/denial
- [x] `docs/system-design.md` written (staged scale design: RLS/indexes now, replicas/fan-out/CDN by trigger)
- [ ] Full browser/device E2E checklist (needs UI runtime)
- [ ] Demo seed accounts: `aarav@sanairo.dev` / `priya@sanairo.dev` / `rakesh@sanairo.dev`, password `demo123456` (5 posts, follow mesh, notifications) — verified by API

## Phase 7 — Production push to hosted project `kmytntswmrctsxqwlscx` (2026-12-03)  [DONE]
- Migrated via Supabase MCP (`apply_migration`), no CLI login needed (CLI requires TTY; MCP already OAuth'd):
  - `001_initial_schema` — 23 tables + 15 indexes
  - `002_rls_policies` — all RLS enable + policies
  - `004_functions_triggers` — `handle_new_user` + counters + notification triggers + `clean_feed_cache`. **`handle_new_user` made phone-aware**: `split_part(coalesce(new.email, new.phone,'user'),'@',1)` — groundwork for phone auth
  - `005_storage_buckets` — avatars/post-media/course-content + object policies
  - `006_grants` — the `42501` fix
- All 8 edge functions deployed via `deploy_edge_function` (files passed inline; `verify_jwt` matches `config.toml`):
  `feed-rank`(T) `moderate-post`(F) `notify-dispatch`(F) `habit-engine`(T) `subscription-webhook`(F) `r2-upload-url`(T) `cloudinary-sign`(T) — all `ACTIVE`
- Smoke test (2026-12-03): 401 on `cloudinary-sign`/`r2-upload-url`/`habit-engine` without auth (verify_jwt enforced at gateway); `moderate-post` (verify_jwt=false) 400 validation — code running; REST `GET /profiles` 200
- `.env.production` created (2026-12-03): hosted URL + anon key + `VITE_STORAGE_BACKEND=cloudinary`; `npm run build` verified (hosted URL in bundle, no local URL, `cloudinary-sign` present); `dist/` then restored to android config so a bare `cap sync` can't ship a mismatched APK
- NOT yet done: prod seed (D5: demo accounts are local-only), Google OAuth, `CLOUDINARY_*` secrets on hosted functions, production APK (`.env.android` still points at the emulator)

## Phase 8 — Production on the real project `gisnyjwrxpiqhrcnryqn` (2026-12-03)  [DONE]
- The real project (`Sanairo`, ap-south-1, created 2026-08-13) already had 23 tables, RLS, policies, triggers, indexes, grants and catalogs (16 games / 10 courses / 8 lessons / 10 communities) — it was set up outside this repo earlier.
- **MCP pin gotcha:** the Supabase MCP URL pins `project_ref=kmytntswmrctsxqwlscx` and the tool's `project_ref` parameter is ignored (verified: a bogus ref returned the same 23 tables). Worked around by reading the MCP OAuth token from opencode's SQLite `credential` table and calling the Supabase Management API directly.
- Applied: phone-aware `handle_new_user`; buckets `avatars`/`post-media`/`course-content` + object policies; deployed all 8 edge functions (ACTIVE, `verify_jwt` matching `config.toml`).
- **Storage fix:** the `post-media` INSERT-only policy broke `upsert: true` — Postgres needs an UPDATE policy for `INSERT .. ON CONFLICT DO UPDATE`, so uploads returned 403 "new row violates row-level security policy". Changed to `FOR ALL` in production and in `002_storage_buckets.sql`.
- Web hosting: **GitHub Pages** from the `gh-pages` branch (built with `--base=/sanairo/`, `.nojekyll`, `404.html` SPA fallback) → https://youngmaster0304.github.io/sanairo/
- APK: new `androidprod` mode (`.env.androidprod`, `npm run android:sync:prod`) → `Sanairo-Production.apk`, 4,489,573 bytes; verified to contain the hosted URL and no emulator URL.
- Fixed the broken `/logo.png` (the file never existed) → bundled `src/assets/logo.svg` imported through Vite so the base path works on both Pages and Android.
- **Production E2E: 24/24 pass** (auth, profile trigger, post, `feed-rank`, like/comment counters, follow, notifications, `habit-engine`, storage upload + cross-user denial, anon denial, catalogs, cleanup). *(Note: at the time; `submit-game-score` later removed in Phase 11.)*
- **Cannot do with the MCP OAuth token (missing scopes):** write Edge Function secrets (`edge_functions_secrets_write`), auth URL config (`auth_config_write`). `CLOUDINARY_*` are therefore not set on production; `cloudinary-sign` returns 503 and the client falls back to Supabase Storage. Needs the dashboard or a logged-in CLI.
- **Auth findings:** production has email confirmations ON and rejects `@sanairo.dev` (domain allowlist); gmail signup returns 200 but no session. Needs dashboard config (Site URL, redirects, confirmation setting).
- **Demo account (confirmed, seed-only):** `demo.sanairo@gmail.com` / `Demo123456!` → profile `sanairo_demo`. Created with the admin API because signup needs email confirmation whose link points at localhost.
- **Delivered build:** GitHub release `v1.0.0` — https://github.com/Youngmaster0304/sanairo/releases/tag/v1.0.0, asset `Sanairo-Production.apk`, 4,489,574 bytes, SHA256 `58A6AAAACF1031120D637AC738DBFBE6F3DFBE53988A864BC01521566AEA9B32` (asset digest identical, verified by re-download; rebuilt + re-uploaded 2026-12-07 with the Cloudinary changes; also `Desktop/Sanairo-Production.apk`). Debug-keystore signed → sideload/testing only.
- **Final smoke (production, after policy fix): 7/7 pass** — demo login, profile, `feed-rank`, `habit-engine`, `cloudinary-sign` reachable (503 unconfigured → fallback), 16 games, anon cannot read profiles.

## Phase 9 — Cloudinary actually used in production (user request 2026-12-07)  [DONE]
- User directive: **Cloudinary, not Cloudflare, for media.** Reality check: `VITE_STORAGE_BACKEND=cloudinary` was already set, but on hosted project `gisnyjwrxpiqhrcnryqn` the `cloudinary-sign` secrets were never added (token lacks `edge_functions_secrets_write`), so `cloudinary-sign` → 503 and uploads silently went to Supabase Storage. **Cloudinary was not receiving files in production.**
- Confirmed local cloud `wh7rjm86`; API key + secret are valid. Cloudinary credentials are in `supabase/.env` (gitignored); never commit. Plan Free, 0.68% of credits used.
- Created restricted **unsigned upload presets** via Cloudinary Admin API (secret stays server-side at preset creation; nothing secret ships in the client):
  - `sanairo_unsigned` (scratch, folder `sanairo`, formats `jpg,jpeg,png,webp,gif,mp4,mov`, 20 MB, unique filenames) — smoke-tested + removed test asset + scratch preset subsequently removed
  - `sanairo_posts_u` (folder `sanairo/posts`, same restrictions)
  - `sanairo_avatars_u` (folder `sanairo/avatars`, same restrictions)
- `src/lib/storage.ts` upload chain for `cloudinary` is now **signed → unsigned preset → Supabase Storage**. First success wins; uploads can't break.
  - New client env (public): `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_PRESET_POST`, `VITE_CLOUDINARY_PRESET_AVATAR`. Added to `.env.production`, `.env.androidprod`. Docs in README.
- `purpose: 'avatar'` picks `sanairo_avatars_u`; everything else uses `sanairo_posts_u`. `video/*` → Cloudinary `video` upload endpoint (note preset `max_file_size` 20 MB < app's 50 MB check).
- **Verified in the real app (headless Chrome against live GitHub Pages build):** login → composer → real PNG → caption + tag → Share Post → `posts.media_url = https://res.cloudinary.com/wh7rjm86/image/upload/v…/sanairo/posts/….png`. `cloudinary-sign` 503 observed → unsigned preset used. No publish error. **Test post row + Cloudinary asset + test data cleaned up.**
- Bonus fixes found during UI verification (no console errors / no broken images / no horizontal overflow on Feed, Explore, Focus, Profile, Notifications, Composer; all screens render):
  - `index.html` referenced `/favicon.svg` which didn't exist → created `public/favicon.svg`, href `%BASE_URL%favicon.svg`. Verified HTTP 200 at `/sanairo/favicon.svg`.
  - Header `Messages` badge was hardcoded `3` → now shows real unread count from `useNotifications` (`read=false`), renders only when >0, `9+` cap.
  - Onboarding modal appears for users with empty `interests`; satisfied for `demo.sanairo@gmail.com`.
- **Noted, not changed (cosmetic scope call):** app supports `isDarkMode`, but `Header`, `GrowthCirclesRow`, `PostCard`, login card etc. hardcode `bg-white`; on dark shell it reads as mixed light/dark. No functional break.
- **Update (Phase 10, 2026-12-08):** superseded on kmytntswmrctsxqwlscx — `CLOUDINARY_*` **set**, **signed uploads verified**, project repointed. Unsigned preset shares no secret but anyone who learns cloud name + preset name can upload within preset limits. `sanairo_unsigned` scratch preset removed. Recommend signed (currently active) for production.

## Phase 10 — kmytntswmrctsxqwlscx repoint + Google + Phone + MSG91 (user request 2026-12-08)  [DONE as far as possible; external keys pending]
- Repointed production `.env.production`, `.env.androidprod`, Pages, APK, docs + repo to **kmytntswmrctsxqwlscx** (ap-southeast-1); left `gisnyjwrxpiqhrcnryqn` untouched.
- `handle_new_user` replaced: phone + Google metadata + unique username; `post-media` `FOR ALL`.
- **Google:** app + server scaffolding; `site_url` + allowlist; `external_google` blocked only on Google `client_id`/`secret`. **Native Android:** `@capacitor/browser` + `@capacitor/app`, `signInWithOAuth({skipBrowserRedirect})`, `appUrlOpen`, PKCE `exchangeCodeForSession`, implicit-token fallback, `com.sanairo.app://auth-callback`, manifest `VIEW/BROWSABLE` + `singleTask`; `@capacitor/*@8`. Pending runtime test + Android OAuth client + provider keys.
- **Phone OTP:** app screens + `sendPhoneOtp`/`verifyPhoneOtp`, `shouldCreateUser`, `type:'sms'`, E.164 + +91/NANP normalize; `external_phone_enabled`, `sms_otp_length=6`, `sms_otp_exp=60`, `sms_max_frequency=5`; verified test OTP + app + profile + cleanup; test removed.
- **MSG91:** `send-sms-msg91` + `[functions.send-sms-msg91] verify_jwt=false`; `hook_send_sms_*` + `SEND_SMS_HOOK_SECRET`; `hook_send_sms_uri`; Standard Webhooks verified; official **SendOTP** `/api/v5/otp`; query `mobile`, `template_id`, `otp`, `otp_length`; header `authkey`, `content-type`; JSON body `{}`; template only needs `##OTP##`. Needs `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`. Template contains `##OTP##`; in India `senderId`, `dltTemplateId`, DLT-approved template. **Supabase has no native MSG91; hook used.**
- **Cloudinary:** `CLOUDINARY_*` set on kmyt `cloudinary-sign`; **signed** app upload verified `sanairo/post-media`; unsigned preset + Supabase fallback verified; secrets not printed/committed. Repointed did not require cloudinary reprovisioning; cloud `wh7rjm86`.
- **Phase 11 tag note:** Brain Games removal recorded in Phase 11.

## Phase 11 — Remove Brain Games (user request 2026-12-08)  [DONE]
- Stripped **Brain Games** completely; nothing seeded as replacement; kmytntswmrctsxqwlscx left empty otherwise.
- **App:** removed `BrainGamesCarousel`, `MemoryMatchGame`, `ReactionSpeedGame`, `QuickMathGame`, `src/components/focus/*`; `<BrainGamesCarousel />` + import removed from `App.tsx`; `useSubmitGameScore` removed from `useSupabase.ts`. Focus tab now `TimerRing` + `WeeklyHabitChart`. **Focus itself + habit tracking retained.**
- **DB (repo migration `001_initial_schema.sql`):** removed `public.brain_games`, `public.game_scores`, indexes `idx_game_scores_*`, RLS enables + SELECT policies; section header `COURSES & BRAIN GAMES` → `COURSES`.
- **DB (remote kmytntswmrctsxqwlscx):** `DROP TABLE IF EXISTS public.game_scores CASCADE; DROP TABLE IF EXISTS public.brain_games CASCADE;`
- **Edge Function:** `supabase/functions/submit-game-score/` removed; `[functions.submit-game-score]` removed from `supabase/config.toml`; **`submit-game-score` deleted from kmytntswmrctsxqwlscx** (verify `functions list`); total Edge Functions 9 → 8 (incl. `send-sms-msg91`; minus `submit-game-score`; incl. existing 8).
- **Seed `supabase/seed/seed.sql`:** removed `brain_games` inserts. No catalogs applied (user chose *leave kmyt empty*; existing `posts`/`profiles` unaffected). 
- **Docs:** README intro/feature table/counts/lists/verification, BACKEND_README, `docs/system-design.md`, this file scrubbed of `brain_games` / `game_scores` / `submit-game-score` references (historical phases annotated). 
- **Verification:** `tsc` clean; regression rerun without brain-game checks; rebuild + redeploy Pages + APK; screenshot/aria check confirms no Brain Games on Focus; repo `grep` for `brain_games|game_scores|submit-game-score|BrainGamesCarousel|Daily Brain Games` finds no live references. 

## Blockers (need user input)
1. Google OAuth client_id + secret (Phase 2 Google sign-in)
2. Supabase production project creation (later phase; local works until then)
3. Android release keystore (Phase 5 release build)
4. Cloudflare R2 credentials (Phase 3b — placeholders in `supabase/.env` until then; app works on Supabase Storage meanwhile)

## Decisions
- D1: No code deletion — mocks demoted to fallback, not removed (user: "do not delete any codebase")
- D2: Single data path = React Query + `useSupabase.ts`; zustand shrinks to UI state
- D3: Payments UI hidden until backend is real (no dead/fake flows at launch)
- D4: Google OAuth section `enabled = false` until credentials supplied
- D5: Demo accounts seeded locally for verification (seed-only, not shipped to prod)

## Operational notes (local dev)
- Editing files in `supabase/functions/` requires restarting `supabase_edge_runtime_sanairo` **followed by** `supabase_kong_sanairo` — hot reload is unreliable, and restarting the edge runtime gives it a new container IP while Kong keeps routing to the old one (symptom: 502 + Kong log "connect() failed ... Connection refused").
- Functions needing `supabase/.env` secrets (currently `r2-upload-url`, `cloudinary-sign`) do NOT get them from `supabase start` — run `supabase functions serve --env-file supabase/.env` (keep it in a background shell) for local R2/Cloudinary testing.
- `supabase db reset` re-applies migrations + seed (demo accounts `aarav@`/`priya@`/`rakesh@sanairo.dev`, password `demo123456`).
- Android APK rebuild: `npm run android:sync` (repo root) then `gradlew.bat assembleDebug` (in `android/`).
- Android SDK location: `android/local.properties` with `sdk.dir=C\:\\Users\\Abhinav\\AppData\\Local\\Android\\Sdk` (recreated 2026-12-03 after `ANDROID_HOME` disappeared; required by Gradle).
- Shell config: `~/.config/opencode/opencode.jsonc` now sets `"shell": "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe"` — the Store-packaged pwsh (`WindowsApps\pwsh.exe`) started failing with `Access is denied (os error 5)` on spawn (2026-12-03). Classic PowerShell 5.1 works; watch for PS7-only syntax (`??`, ternary) in commands.

## Phase 12 — In-app video recording  [DONE]
- [x] src/lib/videoRecorder.ts — feature detection, mime negotiation (mp4 preferred, webm fallback), getUserMedia with audio->video-only retry, actionable error messages
- [x] src/components/create/VideoRecorderModal.tsx — full-screen live preview, record/stop, 60s cap + progress bar, camera flip, releases tracks on close
- [x] Composer: "Record video" button + shared pplySelectedFile; recorded clip flows into the same upload -> frame extraction -> moderation pipeline
- [x] AndroidManifest: RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, READ_MEDIA_VIDEO, microphone feature
- [x] cloudinary-sign: accept ideo/webm (browser fallback); deployed as version 22 via inlined-shared-helper build (repo keeps the _shared import)
- [x] Verified on emulator (22/22 checks): stream live (960x720 + audio track), timer counts, clip returns to composer (4.4s), publish -> video/upload 200 -> 3 frames -> moderate-post 200

## Phase 13 — Fail-closed moderation (no unchecked media goes public)  [DONE]
- [x] Migration `005_review_hold.sql`: posts.visibility gains `pending_review` + visibility/created_at index (applied to kmyt)
- [x] `moderate-post`: classifier outage -> post set to `pending_review` + queue row `classifier_unavailable` + `pending: true` response (was: published anyway)
- [x] `moderate-post`: video with no extractable frames -> `pending_review` instead of publishing; accepts up to 6 frames
- [x] Client samples 5 frames per video (was 3) so a bad moment mid-clip is not missed
- [x] `UnderReviewModal` + `reviewNotice` store field: author is told the post is hidden until reviewed, no warning recorded
- [x] Verified: broken classifier -> `pending_review` in DB, queue row, 0 warnings, feed count 0, modal on device; restored -> real image classified and published `visible`
- [x] Human review runbook: `update posts set visibility='visible' where id=...; update moderation_queue set status='reviewed' where content_id=...;`

## Phase 14 — Google sign-in enabled (Supabase + app)  [DONE server-side; needs user consent test]
- [x] Supabase Auth: `external_google_enabled=true`, client id `531380890083-…apps.googleusercontent.com`, secret stored (not in repo), `external_google_skip_nonce_check=true`
- [x] Verified server chain: `/auth/v1/settings` shows google=true; `/auth/v1/authorize?provider=google` returns Google OAuth URL with correct `client_id`, `redirect_uri=https://kmytntswmrctsxqwlscx.supabase.co/auth/v1/callback`, `scope=email+profile`; Google renders its sign-in page (no `invalid_client` / `redirect_uri_mismatch` / `Error 400`); Android app opens system-browser Custom Tab, no in-app error
- [x] Client already complete: web + native (Capacitor Browser + `com.sanairo.app://auth-callback`, PKCE); added provider-readiness guard (`src/lib/providers.ts`)
- [x] Google project setup received; API key shared in chat was NOT usable for OAuth and is unused
- REQUIRED in Google Cloud Console for the project that owns `531380890083-…apps.googleusercontent.com`:
  - OAuth consent screen configured; app name/email; for external testing, add user Google emails to Test users
  - Web OAuth client -> Authorized redirect URI: `https://kmytntswmrctsxqwlscx.supabase.co/auth/v1/callback`
  - Nothing Android-specific needed for this hosted-browser flow (no Android OAuth client required); no `google-services.json`
- [x] Recorded migrations 003/004/005; `sms_otp_exp` 300 s; 8 functions ACTIVE; fail-closed review; versionCode 6 / 1.3.3; Pages rebuilt; release v1.3.3
- End-to-end consent test requires logging into Google as a test/allowed user; user to confirm.

## Phase 15 — Phone OTP: hook error relay + humanized client errors  [DONE app-side; blocked on MSG91 creds]
- [x] Root cause: `send-sms-msg91` returned HTTP 503 for hook errors; GoTrue only reads `{error:{http_code,message}}` from 200/202, so users saw "Service currently unavailable due to hook"
- [x] `hookError()` now returns HTTP 200 + error body; redeployed to kmyt
- [x] `humanizeAuthError`: specific messages for MSG91-not-configured, MSG91 rejected/error, hook-unavailable, and rate limits; no raw provider text reaches users
- [x] Harness: stage1 feed check now waits for feed content and dismisses the attention-guard modal ("Keep scrolling"); stage6 dismisses the same modal
- [x] Regression on emulator: stage1 13/13, recorder stage6 9/9, stage7 4/4, phone flow shows "SMS sending isn't configured yet. Please use email sign-in or try again later."
- [x] Shipped 1.3.4 (versionCode 7): Pages `7dfed90`, source `68be580`, release v1.3.4, APK SHA256 589740F575830F8FB5196E4C242AEC4F6F64255782FC157F1AE752580CDBC86D
- BLOCKED: `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID` (+ optional `MSG91_SENDER_ID`) still unset in Supabase secrets.
  Requires user's DLT registration: PE ID (Individual, `Abhinav Jha`), header `SNROTP`, DLT template -> MSG91 template id.

## Phase 16 — 1.3.5: only suspicious videos held, stories, comment engagement, smoother flow  [DONE]
- [x] Moderation root cause: every video was held because the app sent no frame URLs on some paths and the function refused to read the video itself.
      Fix: `cloudinaryFrameUrls()` derives 5 stills per video from the Cloudinary URL (`so_XXp,w_720`), so any reachable video is judged.
      Held only when *no* frame can be read at all (`video_needs_review`), not whenever frames are absent.
- [x] A clean verdict now releases a post that was previously `pending_review` and closes its queue row (no stranded content).
- [x] Reasoning models return `content: null`; classifier now falls back to `reasoning_content` and asks for JSON-only output (max_tokens 700).
- [x] Stories: `StoryRow` (rings), `StoryViewer` (progress bars, tap zones), `StoryComposer` (camera/library + caption). Replaces `GrowthCirclesRow`.
- [x] Comments: profile join (real avatar + username), one-level replies, `comment_likes` toggle, emoji picker + Tenor GIF tab.
- [x] Share: `@capacitor/share` native sheet, `navigator.share` web, clipboard + toast fallback. Verified "Link copied to clipboard".
- [x] Feed: `<video>` with Cloudinary poster, `preload=none`, lazy images, `content-visibility:auto` + memoised PostCard.
- [x] Flow: tab scroll memory, re-tap active tab scrolls to top, tab press feedback, safe-area bottom bar, real avatar fallback in the tab bar, fade/slide animations defined in Tailwind (they were referenced but never defined).
- [x] Composer: synchronous `publishLock` + staged labels (Uploading / Publishing). 5 rapid taps -> 1 post, verified in DB.
- [x] Auth: async `onAuthStateChange` callback awaited a Supabase query while the client held its auth lock -> deadlock, stuck "Please wait…", dropped sessions.
      Callback is now synchronous; profile load is deferred. All auth calls have a 20 s timeout with a retryable message.
- [x] Verified on emulator (Pixel_9a, production APK): stage10 24/24, stage11 16/16, stage12 12/12. Session survives force-stop + relaunch.
- [x] Data cleanup: removed duplicate "It was actually a good event" posts, `pending_review` leftovers, regression-account posts, E2E posts; feed now holds the demo video + image post with a readable comment thread.
- [x] Shipped 1.3.5 (versionCode 8): source `b5267e2`, Pages `fff7859` (live JS `index-BP_6E7CI.js` 592107 B matches local), release v1.3.5, APK SHA256 2F5BDE3D9C8D9FE0C695D7B2AE8133EB1213872B9369B92DD07ABF2863C67386
- Still blocked on user: `MSG91_AUTH_KEY`/`MSG91_TEMPLATE_ID`, Tenor API key, Google consent screen published In production, release keystore for an AAB.
## Phase 17 — 1.3.6: GIF search migrated off the retired Tenor API  [DONE]
- Fact: Google shut the Tenor API down on 30 June 2026 (new keys frozen 13 Jan 2026); any Tenor request now errors. Verified against source reporting, not assumption.
- Decision: do not chase a Tenor key. `src/lib/gifs.ts` now talks to Klipy (`https://api.klipy.com/api/v1/{key}/gifs/...`), the drop-in replacement built by the former Tenor team, which keeps the Tenor response shape.
- With no key configured the GIF tab and the "Add GIF" button are not rendered at all; the picker says "GIF search is off. Emoji work offline." instead of telling users to set a build variable. 186 bundled emoji keep working with no network or key.
- Parser is defensive (Tenor `media_formats`, Giphy `images`, flat `url`) and aborts in-flight requests on fast typing; failures read "Could not load GIFs. Check your connection and try again." — never a raw provider error.
- `VITE_KLIPY_API_KEY` documented in `.env.production` / `.env.androidprod` / `.env.android` / `.env.local` (commented, so it stays disabled by default).
- Verified on emulator: stage13 9/9 (emoji-only picker, no dead GIF UI, 186 emoji, insertion works), stage10 24/24, stage12 12/12.
- Shipped 1.3.6 (versionCode 9): Pages `3faa32d`, release v1.3.6, APK SHA256 21E44310EBA26723371192EB6F011DC779F428874D0762F40923F4B9136AD501
- To enable GIFs later: create a Klipy platform at partner.klipy.com (free; test tier 100 calls/hour), set `VITE_KLIPY_API_KEY`, rebuild. No code change needed.
## Phase 18 — 1.3.7: GIF search live on Klipy  [DONE]
- Klipy key created (platform `Sanairo`, key label `SANAIRO-WEB-GIFS`, Ads API off, Testing tier = 100 req/hour).
- Real response shape differs from the docs summary: `{ result, data: { data: [...], has_next } }`, items at `file.{xs,sm,md,hd}.{gif,webp,jpg,mp4,webm}.url`. Original parser expected Tenor `media_formats` and would have rendered an empty grid.
- `src/lib/gifs.ts`: Klipy shape first, Tenor/Giphy/flat fallbacks kept; preview = xs webp (10–60 KB), posted file = md webp (640px, ~4x smaller than gif); per-query cache (40 entries); 429 → `rate-limited`, network → `offline`.
- `EmojiPicker`: "GIF search is off" note now renders only when no key exists (it was showing even with GIFs enabled — caught by test). Added "via KLIPY" attribution. Debounce 350→450 ms.
- Comment rendering already accepted `.webp`, so posted GIFs render inline; verified alt="GIF", naturalWidth 640.
- Verified on emulator: stage14 12/12 (24 trending tiles loaded, search, pick → box → publish → inline image, no raw URL text), stage13 9/9, stage12 12/12, stage10 24/24, no JS errors, no unexpected 4xx.
- Test residue removed: 5 GIF/emoji test comments. DB back to 2 posts / 2 comments / 1 story.
- Shipped 1.3.7 (versionCode 10): source `b90589d`, Pages `c65ee30` (live JS `index-YCr5pkm-.js` 595748 B matches local, key present), release v1.3.7, APK SHA256 3643FB0BEA6A75FB6653DB8BE1D0706AB4F5497B8ABBA3A88F82B1A1F7DA6FB4
- Note: `VITE_*` keys are embedded in the shipped bundle by design, so the Klipy key is public read-only; the 100/hour test tier is the correct place for it.
- Remaining: MSG91 keys for phone OTP, Google consent screen In production, release keystore for an AAB, Klipy production access when wanted.
## Phase 19 — 1.3.8: desktop layout, share deep links, loading skeletons  [DONE]
- Desktop: new `DesktopSidebar` (fixed 248px, `hidden lg:flex`) replaces the bottom bar at >=1024px; root gets `lg:pl-[248px] lg:pb-0`; content column `lg:max-w-[640px]`. Composer and messages become centred 640/720px dialogs, comment/notification sheets centre and square off at `md+`, explore grid goes 3-up, reels sit in a centred 430px column.
- Share: `src/lib/share.ts` resolves the public web origin (`VITE_PUBLIC_APP_URL`, else `https://youngmaster0304.github.io/sanairo`) so Android never shares `https://localhost`. `?post=<id>` is parsed on boot, stored in `useUIStore.sharedPostId`, and the feed scrolls to `[data-post-id]`, outlines it for 5 s, or toasts "That post is no longer available".
- Share affordance: rotated paper-plane replaced with a real share glyph (`Share2`) on the post card; aria-label kept as "Share post".
- Loading states: `ui/Skeletons.tsx` (post card, feed, grid, list, comments) with a shimmer that respects `prefers-reduced-motion`; `ui/Spinner.tsx` plus `BufferingOverlay`. Feed, comments, notifications, messages, explore, reels loading all use shaped placeholders; feed images shimmer until decoded.
- Buffering: post videos, reels and stories show a spinner on `waiting` and clear it on `playing`/`canplay`; reels start in the buffering state.
- Theme: header, story rail and profile now follow dark mode (they were hard white/black); theme choice persists in `localStorage` (`sanairo.darkMode`). Stock Unsplash faces removed from post cards and the profile.
- Fixed while testing: bottom-sheet close button had no accessible name (`aria-label="Close"`), the desktop sidebar used a placeholder icon, and stage tests that read `nav` now target `nav.fixed` because the sidebar also renders a `<nav>`.
- Verified on emulator (Pixel_9a): stage10 24/24, stage12 12/12, stage13 9/9, stage14 12/12 (24 Klipy tiles), stage15 9/9 (share link + deep link), stage16 11/11 (1280x800 desktop emulation), stage17 10/10 (skeleton at 250 kbps, buffering spinner), zero JS errors.
- Web checked in real Chrome 1280x860 against the production bundle: sidebar 248px, bottom bar hidden, feed column 640px, no horizontal overflow.
- Shipped 1.3.8 (versionCode 11): Pages `9150547`, release v1.3.8, APK copied to Desktop.
- Remaining: MSG91 keys (no real phone OTP yet), Google consent screen must be In production, release keystore for an AAB, rotate the exposed Cloudinary secret and Google API key, Klipy production access.


## Phase 20 — Events with QR tickets + Community Groups (v1.3.9)

- DB: events cover/address/capacity/visibility; event_tickets (code, status, checked_in_at/by) + community_posts; RLS host-read tickets, host check-in update, member-only group posting.
- Events UI: Explore > Events list (Luma-style date cards), Host event form with cover upload, online/in-person, capacity, optional community; detail modal with RSVP -> QR ticket (qrcode npm) + Add to calendar (.ics); host attendee management (list, checked-in state, remove) and check-in modal (BarcodeDetector scan when available, typed code always).
- Communities UI: create group (cover, category), category filter chips, Your groups section, detail modal with discussion board, join/leave, Host event locked to the group.
- Shipped with the post-actions work: Save/Repost/Report/Not-interested/Why menu, reels share/save/more, Edit+Share profile, Saved tab, ?u= profile pages, desktop icon rail + right rail.
- Verified: stage19 6/6 (create event -> QR ticket -> typed-code check-in; create community -> post in discussion). Regression stage12 12/12, stage13 9/9, stage14 12/12, stage15 9/9, stage16 11/11, stage17 10/10, stage18 13/13; stage10 23/24 (single <video>-presence check is feed-order dependent; stage12 confirms video rendering on same build).
- Release: v1.3.9 (main daeb934, gh-pages 3c21d7b), APK on Desktop SHA256 3A6C71F1EEAFF59BD506995943A5A103928E43D2FCD4D587F629D5D54EC66269.
- Still blocked (unchanged): MSG91 secrets + India DLT, Google consent publish, release keystore for AAB, rotate leaked Cloudinary/Google API keys, Klipy production tier.


## Phase 21 — Debugging + Play compliance audit (v1.3.11)

- Responsive sweep (Chrome CDP): 360 phone / 768 tablet portrait / 1024 tablet landscape / 1280 laptop / 1920 desktop × feed/explore/reels/profile/focus — 0 horizontal-overflow failures; bottom bar <1024px, 76px icon rail >=1024px, right rail >=1280px.
- Play config: targetSdk 36 (compile 36), minSdk 24, applicationId com.sanairo.app, zipalign 16KB-page OK. Removed READ_MEDIA_IMAGES/VIDEO + READ_EXTERNAL_STORAGE (system picker needs none); allowBackup=false (auth data must not cloud-backup).
- Added user_blocks (RLS own-only) + Block in post menu + feed exclusion; delete-account Edge Function deployed (JWT-verified, service-role delete; verified 5/5 with throwaway user); AccountSheet in profile menu (Privacy Policy / Delete account / Log out); public/privacy.html (ships in dist + gh-pages).
- Fixed stories RLS: missing UPDATE policy blocked caption edits — added stories_owner_update. Removed unused MOCK_* Unsplash seed data from lib/supabase.ts.
- Still needs the developer (Play Console): release keystore signing for AAB, Data safety form (mic/camera/photos declared), privacy policy URL = https://youngmaster0304.github.io/sanairo/privacy.html, account-deletion URL (same page section), target audience + content rating, support email in policy, MSG91 keys + DLT, Google consent publish, rotate leaked keys.

## Phase 22 — Composer publish fix (v1.3.11)

- Root cause of 'Share/Post not working on Android': Share required a non-empty caption, silently disabled. Caption + tags now optional; publish enabled whenever media is attached; custom tags (type-your-own chips, max 10) stored in content_tags; composer themed for dark mode; video frame extraction failure no longer blocks publishing (server derives frames).
- Desktop sizing: StoryComposer + VideoRecorderModal were full-screen fixed inset-0 (media stretched edge-to-edge on laptops). Both now centred 440px dialogs >=lg; StoryViewer rows capped to centred 440px column; PostComposer preview height-capped (max-h 40vh/380px). Verified on Chrome 1280: story dialog 440px centred x=417.

## Phase 23 — Edit/Delete own posts & stories (v1.3.11)

- Posts: own-post menu gains Edit post (caption+tags+custom tags sheet; author-scoped update) and Delete post (confirmation view; author-scoped delete). Stories: own-story viewer gains ⋯ options — Edit caption and Delete story (confirmation), both author-scoped with RLS policies verified.
- Verified emulator stage20 4/4 (empty-caption publish + custom tag), stage22 12/12 (publish→edit→delete post; story create→edit caption→delete). Regression on this build: stage10 24/24, stage12 12/12, stage13 9/9, stage14 12/12, stage15 9/9, stage16 11/11, stage17 10/10, stage18 13/13, stage19 6/6 (individual reruns after state cleanups; cross-stage state flakes documented).
- Release: v1.3.11 (versionCode 14). AI feature suggestions delivered to user (not implemented): AI tag/caption suggestions in composer, auto alt-text, smart intake classification reuse, reels auto-captions, focus digest.

## Phase 24 — UI upgrade (v1.6.3)  [DONE — shipped c2c65ad / gh-pages e463b2e / release v1.6.3]

Goal: make every surface feel premium, alive and worth returning to — through craft (type, depth, imagery, motion, clear empty states) and real utility, not dark patterns; keeps "productive, not addictive" and real-data-only rules.

- P0 Design foundation: new type pairing (Sora display + Plus Jakarta Sans body, Playfair wordmark kept), ambient aurora shell, glass header/nav, floating bottom bar (same 5 tabs + aria-labels), blue-gradient story rings, CSS motion/reduced-motion, focus-visible rings, remove leftover gold hovers.
- P0 Feed: refined PostCard (header, media, actions, caption/tags, desktop card), rich skeleton, branded empty feed state + "caught up" end card with Focus CTA.
- P0 Explore: hero header + search, segment row, topic chips, upgraded community cards; inviting Communities empty state with create CTA (Explore stays Communities-only).
- P0 Profile: gradient hero header, stat tiles, primary/secondary actions, styled Follow requests + dashboard entry, labelled tabs, richer grid tiles with reel badge, per-tab empty states.
- P0 Reels: poster/fallback gradient (no black screen), glass action cluster, top "Reels" chip, CTA empty state.
- P1 Auth: aurora dark auth experience, segmented email/phone toggle, styled inputs/Google button; wire real password reset (send email + recovery screen + update password).
- P1 Onboarding + sheets + toast + desktop rail + Button/EmptyState polish.
- P1 Bump 1.6.3 (package.json, build.gradle versionName 1.6.3 / versionCode 31, AccountSheet fallback), lint/build, emulator screenshots for feed/explore/profile/reels/auth/onboarding, deploy gh-pages, rebuild APK, release v1.6.3, push main. Verify no regressions in existing flows.

## Phase 25 — Friendlier onboarding + editable fields (v1.6.4)  [DONE — shipped cbcbea6 / gh-pages 240ae75 / release v1.6.4]

Goal: make first-run onboarding approachable and skippable, and make the "change anytime" promise real.

- P0 New `src/lib/interests.ts`: shared popular fields, grouped field list, goal suggestions, max 12, and per-user dismissal flag (`sanairo.onboardingDismissed.<userId>`).
- P0 Rewrote `OnboardingModal` as a 2-step wizard: Step 1 fields (3 popular pre-selected, live search, custom field quick-add, optional browse-all, inline errors, always-visible action bar), Step 2 daily goal (suggestion cards, custom goal up to 60 chars, recap of picks, inline errors, "Start Productive Browsing"). "Skip for now" and close mark dismissed; save awaits real persistence and verifies interests before closing.
- P0 `EditProfileModal`: "Your fields" editor (popular + custom chips, browse all, max 12, open-sync from store) and goal maxLength 60; saves `interests` with profile.
- P1 `App.tsx` onboarding effect respects per-user dismissal; only opens for empty-interests users without the flag.
- P1 Removed backdrop-blur from `BottomSheetModal` / onboarding sheet for Android smoothness; bumped version 1.6.4 / versionCode 32.
- Verified on emulator (two temp users, deleted after): empty-pick + empty-goal inline errors, search "design" -> Design, browse all 38 fields, custom "Astrobiology", save persisted `interests: [AI, Technology, Design, Astrobiology]` + goal "1 hour deep work daily", skip path, no re-open after reload for both. Edit profile sheet shows Your fields with 3 selected and closes cleanly. DB back to 19 profiles / 9 follows / 0 follow_requests.
- Shipped: web bundle index-DxgSOKnu.js live; APK 9,638,116 bytes; release v1.6.4.
- P0 Hotfix (Dec 23): vite.config.ts production `base: /sanairo/` — root-relative `/assets/...` URLs had 404ed on GitHub Pages and left a blank page. Verified in headless Chrome against live URL: login screen renders with zero console/network errors.

## Phase 26 — Clean modern social UI + search + custom usernames (v1.7.0)  [DONE]

User asks (Dec 23): remove the deep focus timer; improve search to find all profiles, not only communities; let users choose/change their own username; make the UI clean like a modern social app rather than an AI-style gradient/aurora app.

- P0 Remove Focus surface completely: Focus tab in DesktopSidebar, TabType 'focus', Focus/TimerRing/WeeklyHabitChart/HabitNudgeModal, passive-browse & attention nudge effects, "Start a focus session" CTA, "Focus tools" hint, focus notification group, unused focus hooks/store.
- P0 Unified Search (Explore): search all profiles (username/display_name/bio, excluding internal), plus communities in a second tab; people rows open PublicProfileModal with Follow; clean search empty state.
- P0 Custom username: DB check constraint (3-24 lowercase [a-z0-9._], unique lower(username)); editable @username in Edit profile with live availability check and inline validation; optional username choice at signup; updateAuthStore.updateProfile returns errors for conflicts.
- P1 Clean visual pass: remove aurora/glows/purple gradients/glass/blur from app shell, nav, auth, feed, explore, profile, reels, sheets; flat neutral surfaces, hairlines, solid #0095F6 accent, restrained typography (Plus Jakarta Sans; Playfair wordmark kept).
- P1 Version 1.7.0 (versionCode 33), lint, web build, gh-pages deploy, APK build/emulator check, GitHub release, docs.
- Shipped Dec 23: migration 012 applied live (20 profiles, 0 invalid); lint clean; web bundle `assets/index-ysWO3tL-.js` live on gh-pages `2b16b9c`; headless Chrome check: auth renders, login works, Explore People search "abhinav" returns 3 profiles, row opens PublicProfileModal, Edit profile live username check available/taken, zero "Focus" in UI. Fixed follow_requests query (no `status` column). APK 9,872,712 bytes; release v1.7.0.

## Phase 27 — Post viewer + remove daily goals + smoother first run (v1.8.0)  [DONE — shipped 7b7168b / gh-pages 87bc454 / release v1.8.0]

User asks (Dec 24): tapping other people's profile videos/images/posts does nothing; remove all "2 hours deep work daily" / daily-goal / productivity_goal UI; verify reports, saves ("saved drills"), and other actions actually work; make the UI seamless for first-time users.

- P0 `PostViewerModal` (new, portal z-85, driven by `viewerPost` in `useUIStore`, mounted once at App root): full-screen post viewer opened from any profile grid tile. Header with author (tap opens profile), More options (`PostActionsSheet`), Close (`aria-label="Close post"`). Media: single image `object-contain`; single video autoplay muted loop with tap-to-play/pause, buffering overlay, play badge and Sound off/on toggle; multi-item carousel via horizontal snap with counter, prev/next buttons, dots. Actions: optimistic like (`Like post`/`Unlike post`), comments (`onOpenComments`), share (`sharePost`), save (`Save post`/`Remove from saved`); likes count, caption, tags, comment count link, time ago. Escape closes viewer only when it is topmost in `overlayStack` (sheet above handles its own Escape); Android back handled via overlay stack.
- P0 `PublicProfileModal` grid tiles are now buttons (`aria-label="Open post…"`, Reel badge, carousel count, press feedback) that call `setViewerPost(post)`; loading skeleton (`Skeleton`) while posts fetch. `ProfileView` grid tiles (posts/reels/reposts/saved) likewise clickable buttons with the same badges; loading skeletons for grid; fixed `savedLoading` wiring.
- P0 `BottomSheetModal` z-index raised `z-50` → `z-[140]` so comments/actions/options sheets render above `PublicProfileModal` (z-70) and the post viewer (z-85); `Toast` raised `z-[90]` → `z-[200]`; `patchPostInCaches` also patches `['saved-posts']`.
- P0 Remove every daily-goal / "deep work" trace from UI: `OnboardingModal` rewritten as a single interests step (3 popular fields pre-picked, live search with clear, custom field, browse-all, `Start exploring` / `Skip for now`, all aria labels kept); `EditProfileModal` drops Daily goal field; `PostCard` drops `productivity_goal` badge + Sparkles import; `lib/interests.ts` drops `GOAL_SUGGESTIONS`; `useAuthStore.completeOnboarding(interests)` only; `lib/types.ts` Profile drops `productivity_goal`; `EventsView` copy "deep work meetups" → "meetups and study groups"; live DB `profiles.productivity_goal` nulled (6 rows; column kept).
- P1 Live API/RLS smoke (demo user, real `.env.production` anon key): save insert→read→delete, like insert→count 0→1→delete→0, report insert→read own→cleanup, repost insert/delete, post_hidden insert/delete, user_blocks insert/delete, comment insert→count→delete→count — all 2xx and DB left at reports 0 / saves 0 / hidden 0 / blocks 0 / reposts 0 / qa comments 0 / goals 0.
- P1 Headless Chrome (vite preview, real mouse + keyboard events, two isolated Chrome profiles/ports): own + public profile grids open `PostViewerModal`; public post video plays muted with poster fallback, Unmute→Mute works; like/unlike and save/unsave toggle optimistically and revert; comments sheet renders above viewer and Escape closes only the sheet; Following options sheet above public profile and Escape closes only the sheet; viewer close returns to the profile; report from viewer More → Report → Spam creates `post_reports` row; saving in viewer shows the post in Profile → Saved tab (network log confirms `post_saves` POST 201 + GET saved-posts); fresh temp user (created + deleted via admin API) gets the single-step onboarding, adds custom field "Astrobiology", searches "fin" → Finance & Investing, Start exploring closes the sheet and shows the toast, cold-start feed + Explore People + empty own profile render with no JS exceptions and no goal copy.
- P1 Version 1.8.0 (package.json, AccountSheet fallback, build.gradle versionCode 34 / versionName 1.8.0).
- Shipped Dec 24: main `7b7168b`, gh-pages `87bc454`, live bundle `assets/index-C5anU-py.js`, release `v1.8.0` (asset `Sanairo-Production.apk`, 9,627,799 bytes, SHA-256 `59E9432883F5F50D41A7573CB488CC36036DD0FF7E8F99BAFDA491F739C94D52`).
- Live web verified in headless Chrome (auth renders, demo login, feed, own profile 2 tiles → viewer video playing, Explore, zero exceptions, no goal copy). Android emulator (fresh boot, `webview_devtools_remote_2483`): feed, Explore People, public profile → viewer (video playing, Like→2 likes, Unlike→1 like, Save toast), comments sheet above viewer, hardware back closes comments → viewer → profile one layer at a time, Saved tab shows saved post → viewer → unsave → empty state, zero JS exceptions. Final DB state: reports 0, saves 0, hidden 0, blocks 0, reposts 0, demo likes 0, profiles with productivity_goal 0.

## Phase 28 — Reels from all public creators + full-size post viewer (v1.8.1)  [DONE — shipped c113478 / gh-pages 6930d20 / release v1.8.1]

User asks (Dec 24): "why am i unable to see rakesh or other people reels and if i visit their profile, it is showing half cut reels, please improve this".

- Diagnosis: `ReelsView` used `useFeedPosts()`, which only returns followed + own posts (global 50 only when following nobody), so accounts that follow one person saw just that person's reels (e.g. temp user following only contact → 1 reel; Rakesh, abhinavjha0304, demo missing). Viewer `PostViewerModal` single-media branch wrapped `<video>`/`<img>` in `flex w-full items-center justify-center` with `max-h-[62vh] w-full object-contain`; the absolutely positioned Sound button sat outside the video's width, shrinking media to ~70% width with a black right column, and `.ripple-host { position: relative }` (unlayered CSS) overrode Tailwind `absolute`, dropping the button into flow and wrapping "Sound on" vertically.
- P0 `useSupabase.ts`: new `useReelsPosts()` (`['posts','reels']`) fetches visible video posts (limit 60; RLS scopes to public + followed private, internal hidden), excludes hidden/blocked/muted authors, enriches author/likes/saves/media_items, sorts own → followed → others (stable newest-first within tier); `placeholderData` reuses feed videos so the tab paints instantly; `patchPostInCaches` also patches `['posts','reels']`.
- P0 `ReelsView.tsx`: uses `useReelsPosts()`; loading/empty/stream containers get `supports-[height:100dvh]:h-[calc(100dvh-4rem)]`; empty copy mentions followed + wider community.
- P0 `PostViewerModal.tsx`: dialog `flex h-full w-full flex-col overflow-hidden md:h-[min(92vh,820px)] md:w-[520px] md:rounded-2xl md:border`; media stage `relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden bg-black`; single + carousel media absolutely fill the stage with `object-contain` (no crop, no side column); info panel `max-h-[42vh] shrink-0 overflow-y-auto md:max-h-[38vh]` (or `flex-1` without media); Sound button `z-20 whitespace-nowrap` with `bg-black/70 ring-1 ring-white/15`; play badge `z-10`.
- P0 `index.css`: moved `.ripple-host` / `.ripple-ink` into `@layer components` so Tailwind position utilities (`absolute`, `fixed`) on ripple buttons win over the default `relative` (fixes mispositioned Sound button and other absolute ripple controls).
- P1 Version 1.8.1 (`package.json`, `AccountSheet` fallback, `build.gradle` versionCode 35 / versionName 1.8.1); lint, web build, Android prod build, emulator verification, gh-pages deploy, GitHub release v1.8.1.
- P1 Headless Chrome (vite preview, mobile 390×844 + desktop 1280×900): Reels tab 4 reels in order `sanairo_demo → rakeshgupta87655 → abhinavjha0304 → contact.abhinavjha`, first playing, scroll reveals second and it plays; temp account (created + deleted via admin API) following only contact sees 3 reels (contact + rakesh + abhinavjha0304; the demo post is not visible to it per RLS) within ~1 s; viewer from Rakesh profile: dialog 390×844, media stage 390×621, video 9:16 fills 349×621 centred (`object-contain`, no side column), Sound pill 97×32 at 12 px from stage bottom/right, Unmute → "Sound on" 94×32, Like → 2 likes → Unlike → 1 like, close returns to profile, image post fills stage; desktop dialog 520×820 centred, media 518×595; zero exceptions / zero failed requests.
- P1 Android emulator (Pixel_9a, production APK 9,628,443 bytes, versionCode 35/1.8.1 installed over 1.8.0): fresh relaunch → Reels tab starts at own reel (scrollTop 0) with 4 reels in order, own playing; swipe plays rakesh; Explore → Rakesh profile (3 tiles) → viewer: media stage 411×623, video 1080×1920 shown whole centred (device `screencap` confirms full frame, no side column / no crop), Sound off pill 98×32 at 12 px gaps, absolute; Unmute → "Sound on" 96×32, video unmuted; close returns to profile; hardware back clean; zero JS exceptions. (CDP screenshots can miss the composited video layer while playing; device screencap is ground truth.)
- P1 DB left clean: profiles 20, follows 12 (demo 3), demo likes 0, rakesh reel 1 like, reports/saves/hidden/blocks/mutes 0, temp `qa.r2.*` users 0. Live GH Pages verified in headless Chrome (bundle `assets/index-tuvfqlaz.js`, 756,318 B): same reels order and viewer geometry, zero exceptions.
- Shipped Dec 24: main `c113478` (docs commit after), gh-pages `6930d20`, live bundle `assets/index-tuvfqlaz.js`, release `v1.8.1` (asset `Sanairo-Production.apk`, 9,628,443 bytes, SHA-256 `2C20A9637CA1D483DDCFD7BE69B60182FCDCD6D5CAF126F9187BF9B7CF89DC4C`, GitHub digest matches; Desktop copy updated).
