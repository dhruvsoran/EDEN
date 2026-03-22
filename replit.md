# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port 8080)
│   ├── eden-ai/            # Expo mobile app (Eden AI study companion)
│   └── admin/              # React+Vite admin panel web app (/admin/)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── integrations-openai-ai-server/  # Replit AI Integrations OpenAI proxy
├── scripts/
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## Eden AI App

A cross-platform Expo mobile app for **Class 10–12** Indian students (CBSE/ICSE/State Board). Pricing: ₹10/month (Eden Pro).

**Features:**
- Socratic AI doubt-solving chat (streaming SSE, OpenAI GPT-4o)
- **Papers tab**: Admin-uploaded exam papers, AI extraction from PDF, full exam environment (timer, sections, MCQ answer), post-submit solutions view
- **Strategy tab**: Socratic AI study planner using configurable master prompt from DB; streaming chat UI
- AI smart notes (generated revision notes with key terms)
- Progress tracker (Eden Score, flame streak, subject heatmap, weak area alerts)
- Settings tab: profile editor, dark mode toggle, logout, upgrade to Pro
- Dark mode: full theme support via `ThemeContext` + `useColors()` hook, persisted in AsyncStorage
- Freemium: free tier limits (20 doubts/day, 10 notes, locked papers); Pro = ₹10/month via WhatsApp
- Weekly parent WhatsApp report every Sunday 9AM IST

**6 Tabs:** Home, Chat, Papers, Strategy, Progress, Settings (Notes & Planner removed; Papers + Strategy added)

**Exam flow:** Papers list → Instructions → Exam (timed, sections) → Submit → Results → Solutions (only after submit)

**Exam screens:**
- `app/exam/[paperId].tsx` — instructions + start
- `app/exam/attempt/[attemptId].tsx` — exam environment
- `app/exam/results/[attemptId].tsx` — score + Eden points earned
- `app/exam/solutions/[attemptId].tsx` — step-by-step solutions (gated on submitted attempt)

**Tech:**
- Expo SDK 54, expo-router v6 (file-based routing)
- React Query (@tanstack/react-query) for data fetching
- AsyncStorage for auth persistence + theme persistence
- Inter font family, emerald/forest color theme (light + dark variants)
- `ThemeProvider` in `_layout.tsx` wraps whole app; `useColors()` returns theme-aware `AppColors` object
- `KeyboardAvoidingView` from `react-native-keyboard-controller`
- `useSafeAreaInsets()` for all padding (no hardcoded values)
- Inline error messages instead of `Alert.alert` (which fails on Expo web)
- Planner default exam date: 30 days out; visible form validation errors

**DB schema tables:** students, doubt_sessions, study_plans, smart_notes, conversations, messages, ai_logs

**Auth:** Name + password stored in DB (plaintext); student session persisted in AsyncStorage.

**API base:** All API calls use `getApiUrl()` from `lib/query-client.ts` which reads `EXPO_PUBLIC_DOMAIN`.

## Admin Panel (Separate Web App at /admin)

Admin panel is a separate React+Vite web app at `/admin/`.

**Login:** Name = `Dhruv Soran`, Password = `199999` (client-side check; sets `x-admin-phone: 7818093944` header for all subsequent API calls)

**Pages:**
- **Dashboard**: stats (students, AI calls, notes), this week summary, AI usage breakdown
- **Students**: searchable list with Eden Score, plan badge; upgrade/downgrade plan; delete
- **Papers**: upload exam papers with PDF, AI extraction (questions + solutions), lock/unlock, attempt counts
- **Exam Attempts**: all student exam sessions across all papers, scores, time taken
- **Guest Sessions**: diagnostic tests by non-registered users, conversion tracking
- **AI Logs**: filterable by type (doubt/note/exam/plan)
- **Chatbot Config**: edit Strategy tab master prompt stored in `chatbot_config` DB table

**API auth:** All admin API calls include `x-admin-phone: 7818093944` header (middleware in `admin.ts`).

## WhatsApp OTP Verification (Twilio Verify)

Signup is a 2-step flow:
1. Fill form → tap "Send OTP to WhatsApp" → calls `POST /api/eden/send-otp`
2. Enter 6-digit OTP → calls `POST /api/eden/verify-otp` → on success, creates account

**OTP backend:** Uses **Twilio Verify** service (not manual Map storage).
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SID` secrets required.
- Dev fallback: if Twilio not configured, OTP is auto-approved (logged to console only).
- Phone numbers auto-normalized to E.164 (`+91` prefix) via `cleanPhone()`.

## Freemium Plan System

Students have two tiers, stored in `students.plan` column (`"free"` | `"paid"`).

**Free tier limits:**
- Exam Predictor: **5 papers per subject** (enforced on API, checked by counting `ai_logs` where `type='exam'` and `subject=X`)
- Smart Notes: 10 notes total
- AI Chat: 20 doubts per day

**Paid (Eden Pro) tier:** Unlimited everything.

**Plan management:**
- Admin can upgrade/downgrade via the Students tab in the in-app admin screen (calls `POST /api/eden/students/:id/upgrade` with `x-admin-phone` header)
- Students upgrade by contacting admin on WhatsApp (button in upgrade.tsx and settings.tsx)
- Upgrade screen: `app/upgrade.tsx` — free vs pro comparison, feature list, WhatsApp CTA

**API endpoints:**
- `GET /api/eden/students/:id/usage` — returns plan, per-subject exam usage, notes count, daily doubts
- `POST /api/eden/students/:id/upgrade` — admin-only (x-admin-phone header required), sets plan + planActivatedAt

**Paywall flow (exam predictor):**
1. Screen loads → fetches usage from `/usage` endpoint
2. Usage bar shown below subject selector (X/5 for free users)
3. If limit reached → button changes to "Upgrade to Eden Pro"
4. API also enforces limit (returns 403 with `error: "FREE_LIMIT_REACHED"`)

## Weekly Parent WhatsApp Reports

Every **Sunday at 8:00 AM IST**, a cron job sends a WhatsApp message to each student's parent with:
- Weekly activity: doubts asked, notes created, plan days followed, exam papers practiced
- Eden Score + change, streak days, plan tag (Eden Free / Eden Pro ⭐)

**Setup:** `TWILIO_WHATSAPP_NUMBER` (the WhatsApp-enabled Twilio sandbox number, e.g. `whatsapp:+14155238886`) is the FROM number. `TWILIO_PHONE_NUMBER` is NOT used for WhatsApp reports.
Scheduler is registered in `api-server/src/lib/weeklyReport.ts` and started from `index.ts`.
Admin can trigger a manual report from `POST /api/eden/admin/weekly-report/trigger`.

## Exam Predictor — In-App Only

PDF download removed by design (to prevent paper piracy). Students can only view papers and solutions inside the app. Tap any question to reveal the step-by-step solution inline.

## API Server

Routes at `/api/`:
- `/api/eden/` — student CRUD, doubt sessions (streaming SSE), notes, study plans, exam predictor, exam solutions, progress
- `/api/admin/` — admin login, stats, students list, student detail, delete student, AI logs

## AI Logging

The `ai_logs` table records every AI interaction:
- **doubt**: Chat session questions + AI responses
- **note**: Smart notes generated (subject, topic, content preview)
- **exam**: Exam predictor papers generated (class, subject)
- **plan**: Study plans generated (planned)

`logAiActivity()` is called in `eden.ts` after each AI feature completes.

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Color System

`constants/colors.ts` has `lightColors`/`darkColors` with a gray-based palette. Always use `useColors()` hook. Legacy compat props (`offWhite`, `textDark`, `textMid`) are included.

## Known Cautions

- **NO `Alert.alert`** on Expo web — use inline error JSX or `window.confirm`
- **NO ShakeView** anywhere — removed from notes.tsx and chat.tsx
- **SpringButton** uses `unstable_pressDelay={80}` to prevent scroll-triggered animations
- Web top padding: `67px`, bottom: `34px` (from `useSafeAreaInsets`)
