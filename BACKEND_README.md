# Sanairo Backend

Supabase-backed backend for the Sanairo social media app.

## Setup

1. **Install Supabase CLI**
   ```bash
   npm i -g supabase
   ```

2. **Link to your Supabase project**
   ```bash
   cd sanairo-app
   supabase link --project-ref <your-project-ref>
   ```

3. **Run migrations**
   ```bash
   supabase db push
   ```

4. **Seed data**
   ```bash
   supabase db seed
   ```

5. **Deploy Edge Functions**
   ```bash
   supabase functions deploy feed-rank
   supabase functions deploy moderate-post
   supabase functions deploy notify-dispatch
   supabase functions deploy habit-engine
   supabase functions deploy submit-game-score
   supabase functions deploy subscription-webhook
   ```

## Edge Functions

| Function | Purpose | Auth |
|---|---|---|
| `feed-rank` | Ranks and serves personalized feed with ad injection | User JWT |
| `moderate-post` | Auto-moderates content via OpenAI moderation API | Service role |
| `notify-dispatch` | Creates in-app notifications | Service role |
| `habit-engine` | Focus sessions, habit tracking, nudge system | User JWT |
| `submit-game-score` | Anti-cheat validated game score submission | User JWT |
| `subscription-webhook` | Razorpay/Stripe webhook handler | None (webhook) |

## Environment Variables

Set these in Supabase Dashboard > Settings > Edge Functions:

```
OPENAI_API_KEY=sk-...           # For content moderation
PAYMENT_WEBHOOK_SECRET=...      # Razorpay/Stripe webhook secret
```

## Database Tables

- `profiles` — Extended user profiles (extends auth.users)
- `posts`, `comments`, `likes` — Content system
- `follows` — Social graph
- `feed_cache` — Pre-computed feed rankings
- `focus_sessions`, `habit_interventions` — Productivity tracking
- `courses`, `lessons`, `course_progress` — Learning system
- `brain_games`, `game_scores` — Gamification
- `communities`, `community_members` — Communities
- `events`, `event_rsvps` — Events
- `subscriptions` — Premium tier
- `ad_campaigns`, `affiliate_links`, `affiliate_clicks` — Monetization
- `moderation_queue` — Content moderation
- `notifications` — In-app notifications

## Architecture

- **RLS on every table** — authorization enforced at database level
- **Edge Functions** for business logic that can't be client-side
- **Triggers** for like/comment counts, auto-profile creation, notifications
- **No traditional server** — everything runs on Supabase managed infra
