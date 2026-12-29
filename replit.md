# Soccer Diary — Replit Agent Guide

> Last checked against the code: December 2026. If this file and the code disagree, the code wins. Update this file whenever you change how something works.

## Overview

Soccer Diary is a habit-forming training journal mobile app for soccer players. Players log training sessions with mood, duration, skills worked on, notes and an optional photo/video. The app has a Home dashboard, session timeline, stats and charts, XP and player levels, achievement badges, a shareable Player Card, Social, and AI coaching insights for Pro users.

The project is a **React Native (Expo)** app with an **Express.js** backend and a **PostgreSQL** database (Drizzle ORM). User accounts, diary entries and Pro status are stored on the server. A few things are still stored only on the phone (see "Still stored on the phone" below).

## User Preferences

Preferred communication style: Simple, everyday language.

## Rules for every task

- Read replit.md first. If it disagrees with the code, trust the code.
- Do only what the prompt asks. If you spot something else, list it at the end.
- Database: additive changes only, written as safe re-runnable SQL in server/db/migrate.ts and matched in shared/schema.ts. Do not run db:push. Never drop or rename a table or column, and never delete user data. Run the migration on the development database only.
- The server decides everything that matters: who can see what, scores, winners, XP. Never trust the app for that. Validate every request with zod, the way server/routes.ts does now.
- Never return email, password hash, age or real name of one user to another user.
- Keep the Night match look: colors from client/constants/theme.ts, Manrope, glass cards. One main action per screen. Touch targets at least 44px. No text smaller than 11px on anything new.
- Use plain words a 9 year old can read. No guilt or threats about missed days or lost streaks. No exclamation points.
- Every new screen needs a loading, an empty and an error state.
- Real data only. No made-up players or sample numbers in the app.
- When done: run npm run check:types with zero errors, start the server and the app, test what you built, update replit.md, commit, and make a checkpoint.

## System Architecture

### Frontend (React Native / Expo)

- **Framework**: Expo SDK 54, React Native 0.81, new architecture enabled, React Compiler enabled
- **Entry point**: `client/index.js` → `client/App.tsx`
- **Path aliases**: `@/` maps to `./client/`, `@shared/` maps to `./shared/`
- **Navigation**: React Navigation v7
  - **Root stack** (`client/navigation/RootStackNavigator.tsx`): Onboarding → Auth → Main (tabs), plus modal screens: NewEntry, DiaryDetail, EditProfile, Insights, Templates, Upgrade, PlayerCardModal
  - **Bottom tabs** (`client/navigation/MainTabNavigator.tsx`): Home, Timeline, Stats, Card, Profile, plus a floating "+" button for a new entry. Social and Achievements remain reachable from Profile.
  - **NewEntry**: 5-step wizard (Mood → Duration → Skills → Notes → Media) with progress bar and confetti on save; single-form layout when editing
- **State**: React Context (AuthContext, DiaryContext, PremiumContext, XPContext, AchievementContext) on top of **TanStack Query** for server data. No Redux/Zustand.
- **API calls**: `client/lib/query-client.ts` (`apiRequest`, `getQueryFn`). It reads the server URL from `EXPO_PUBLIC_DOMAIN` and adds the `Authorization: Bearer <token>` header automatically.
- **Auth token storage**: `client/services/tokenStorage.ts` — Expo SecureStore on iOS/Android, AsyncStorage on web only.
- **Styling**: `client/constants/theme.ts`, dark “Night match” gradient, gold `#FFC83D` accent, glass cards, Manrope font. See `design_guidelines.md`.
- **Animations**: React Native Reanimated
- **Key libraries**: expo-haptics, expo-image-picker, expo-video, expo-sharing, react-native-view-shot, react-native-svg (charts), expo-blur, expo-linear-gradient, @expo-google-fonts/manrope, react-native-keyboard-controller, expo-apple-authentication, expo-auth-session

### Backend (Express.js)

- **Entry point**: `server/index.ts` (port from `PORT`, default 5000). Handles CORS for Replit domains/localhost, serves the landing page (`server/templates/landing-page.html`) and the Expo static build in production.
- **Auth helpers**: `server/auth.ts` (signs/verifies JWTs, 90-day expiry; server refuses to start without `JWT_SECRET` or `SESSION_SECRET`), `server/middleware.ts` (`requireAuth` reads the Bearer token and sets `req.user`), `server/oauth.ts` (verifies Apple and Google ID tokens)
- **Database connection**: `server/db/index.ts`
- **API routes** (`server/routes.ts`):
  - `POST /api/auth/session` — sign in or sign up. Body is one of:
    - `{ provider: "apple", idToken, name? }`
    - `{ provider: "google", idToken, name? }`
    - `{ provider: "email", email, password, name?, isSignUp? }` (bcrypt hashed, min 8 chars)
    - Returns a JWT. Rate limited (10 per 15 min).
  - `GET /api/auth/me` / `PATCH /api/auth/me` — get or update the signed-in user's profile
  - `DELETE /api/auth/me` — permanently delete the signed-in user's account
  - `GET /api/entries`, `POST /api/entries`, `PUT /api/entries/:id`, `DELETE /api/entries/:id` — diary entries for the signed-in user only
  - `POST /api/waitlist` — add an email to the Pro waitlist (no auth, rate limited)
  - `POST /api/ai-insights` — Pro-only; ignores the request body and analyzes the signed-in user's 20 most recent diary entries. Requires at least 3 entries; notes are limited to 500 characters each before sending to OpenAI. Returns `insights`, `weeklyTip`, `moodAnalysis`, `skillRecommendation`. Requires auth, rate limited 10/hour per user.
  - `GET /api/me` — signed-in user's profile including `isPremium`
  - `POST /api/upgrade` — marks the user as Pro. **Disabled unless `ALLOW_DEV_UPGRADE=true`.** Placeholder until real payments exist.

### Database (Drizzle ORM + PostgreSQL)

- **Schema**: `shared/schema.ts`. Config: `drizzle.config.ts` (uses `DATABASE_URL`).
- **Tables**:
  - `users` — id (UUID), email (unique), name, provider (`email`/`apple`/`google`), provider_id, avatar_url, team, position, preferred_foot, age, password_hash, is_premium, created_at
  - `diary_entries` — id (UUID), user_id (FK → users, cascade delete), date, mood, duration_minutes, notes, skills (jsonb), video_url, media_type, xp_awarded, created_at, updated_at
  - `waitlist` — id, email (unique), created_at
  - `conversations` / `messages` (`shared/models/chat.ts`) — leftovers from the old Replit AI chat integration. Not used by the app.
- **Schema changes**: `npm run db:push` (drizzle-kit). There is also a hand-written migration script, `server/db/migrate.ts` (`npm run db:migrate`), that upgraded the old users table.
- **Shared client types**: `shared/types.ts`

### Authentication

- Real accounts with JWTs. Sign-in options: **Apple** (iOS), **Google**, and **email/password**.
- Flow: Onboarding (3 screens) → Auth screen → Main app. The JWT is saved in SecureStore; the user profile is cached in AsyncStorage for fast startup and refreshed from `/api/auth/me`.
- Google Sign-In only works when `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`, and `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (app) and `GOOGLE_CLIENT_IDS` (server, comma-separated) are set. Without them the app shows a "use email sign-in" message.
- Apple token audience is checked against `com.soccerdiary.app` and `host.exp.Exponent` (Expo Go).

### Diary data

- Entries are loaded and saved through the `/api/entries` routes using TanStack Query in `DiaryContext`.
- XP is calculated by the server for each entry, and the total comes from summing `xpAwarded` across the entries list.
- On first launch after the update, any old entries saved on the phone (`@soccer_diary_entries`) are uploaded to the server once, then marked done with `@soccer_diary_migrated_v2`.

### Player ratings and streak badges

- Skill ratings start at 45. Each entry adds up to 90 training minutes, split evenly across its distinct skills. The rating is `min(99, 45 + round(54 * (1 - exp(-minutes / 900))))`.
- Home and the Player Card use the same six skill ratings and rounded overall rating. Home's top and lowest skills use those same ratings.
- Week Warrior and Iron Will use the longest consecutive training streak in the saved entries. Their progress and the Player Card personal best use that same streak.
- The Tactics skill is labeled TAC on the Player Card.

### Premium / Pro

- `PremiumContext` reads `isPremium` from `GET /api/me`. Every Pro feature is currently gated by that one flag.
- Pro features: AI insights, advanced charts, unlimited entries, video attachments, social sharing, premium training templates.
- **No real payments yet.** The Upgrade screen says Pro is "coming soon" and collects waitlist emails.
- The AI insights route enforces Pro access on the server and builds its prompt from the user's most recent saved entries.

### Still stored on the phone (not on the server)

These reset if the user reinstalls or switches phones:
- Already celebrated badge IDs (`@soccer_diary_earned_badges_<userId>`, AchievementContext; earned badges are derived from entries)
- Social tab friends list and country (`@soccer_diary_friends`, `@soccer_diary_country`)
- Onboarding-complete flag and cached user profile (fine to keep on the phone)

### Media (photos/videos)

- Picked or recorded with expo-image-picker. **Files are not uploaded.** The entry saves the phone's local file path in `video_url`, so media only shows on the phone that created it.

### Social feature

- `client/screens/SocialScreen.tsx`. The Global/National/age-group leaderboards currently use a **hard-coded list of made-up players** (`GLOBAL_PLAYERS`). There is no real leaderboard data from the server yet. Friends are stored locally on the phone.

## Known gaps before App Store / Play Store launch

Do not assume these are done:
1. Social leaderboard uses fake players (replace with real data or hide for launch)
2. Photos/videos are not uploaded to storage
3. Fixed: XP is calculated on the server and earned badges are derived from entries; only the already-celebrated badge list stays on the phone
4. No privacy policy or terms of service page
5. No `eas.json` / EAS Build setup for store builds
6. No real payments for Pro

## Build & Dev Scripts

- `npm run expo:dev` — Expo dev server with Replit proxy config
- `npm run server:dev` — Express server with tsx
- `npm run server:build` / `npm run server:prod` — bundle and run the production server
- `npm run db:push` — push the Drizzle schema to PostgreSQL
- `npm run db:migrate` — run `server/db/migrate.ts`
- `npm run expo:static:build` — build Expo web output for static serving
- `npm run check:types` — TypeScript check (must pass with zero errors)
- `npm run lint` / `npm run lint:fix` — ESLint (most current errors are Prettier formatting; `lint:fix` clears them)

## Environment Variables / Secrets

- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` (or `SESSION_SECRET`) — **required**, signs login tokens
- `AI_INTEGRATIONS_OPENAI_API_KEY`, `AI_INTEGRATIONS_OPENAI_BASE_URL` — OpenAI for AI insights
- `GOOGLE_CLIENT_IDS` — server, comma-separated Google OAuth client IDs
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` — app, iOS Google OAuth client ID
- `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` — app, Android Google OAuth client ID
- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` — app, web Google OAuth client ID
- `EXPO_PUBLIC_DOMAIN` — app, API server address
- `ALLOW_DEV_UPGRADE` — set to `true` only for testing the Pro upgrade
- `REPLIT_DEV_DOMAIN`, `REPLIT_DOMAINS`, `PORT` — set by Replit