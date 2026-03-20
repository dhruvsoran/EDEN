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

A cross-platform Expo mobile app for **Class 6–12** Indian students.

**Features:**
- Socratic AI doubt-solving chat (streaming SSE from backend, OpenAI GPT)
- Smart study planner (AI-generated day-by-day schedule)
- AI smart notes (generated revision notes with key terms)
- Progress tracker (Eden Score, flame streak, subject heatmap, weak area alerts)
- Settings tab: profile editor, dark mode toggle, logout, account info
- Dark mode: full theme support via `ThemeContext` + `useColors()` hook, persisted in AsyncStorage
- Exam Predictor: Full 80-mark/3-hour CBSE board-pattern PDF exam papers for Class 10/12 + step-by-step solution PDFs. Board exam alert (🎯 badge) shown for Class 10/12
- Full personalization: all AI features tailored to student's actual class level (6–12)
- PDF generation: expo-print + expo-sharing; HTML→PDF; opens print dialog on web, saves+shares on native

**6 Tabs:** Home, Ask Eden, Planner, Notes, Progress, Settings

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

## Eden Admin Panel

React+Vite web app at `/admin/` for admin phone `7818093944`.

**Features:**
- Login: phone number verified against admin phone
- Dashboard: total students, AI calls, notes, sessions; new students/AI calls this week; class/board/feature usage charts
- Students: searchable/filterable table; Class 10/12 get 🎯 badge; inline delete with confirmation
- Student Detail: profile info, AI log viewer (filterable by type), notes list with tabs
- AI Logs: global log feed with type/search filter, pagination; click student name → student detail

**Tech:**
- wouter for client-side routing (base: `/admin/`)
- React Query for data fetching (30s staleTime)
- Tailwind CSS (emerald primary color scheme)
- Admin auth via `x-admin-phone` header; stored in `sessionStorage`
- All pages in `artifacts/admin/src/pages/`; API helper in `artifacts/admin/src/lib/api.ts`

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
