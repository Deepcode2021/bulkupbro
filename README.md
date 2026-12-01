# BulkLog

A minimalist, low-friction bulking and bodyweight tracker designed to help you verify whether your weight-gain routine is working without maintaining a tedious food diary.

**Core Philosophy:** **Eat → Log → Weigh → Track Progress.**

Inspired by the streamlined bulking approach in Tyler Tong's *"How I Bulked Up FAST As a Skinny Guy (The Lazy Way)"*, BulkLog cuts away calorie-counting friction so logging a meal or weigh-in takes only a few seconds.

---

## Project Description

Traditional nutrition apps force you to search food databases, weigh every ingredient, scan barcodes, and calculate macronutrient ratios. For hardgainers and busy lifters trying to eat in a consistent surplus, that overhead often leads to burnout and abandoning tracking altogether.

**BulkLog** takes the opposite approach:

- **Approximate meal calories only**: Log rough calorie totals for **Breakfast**, **Lunch**, **Snacks**, and **Dinner** in seconds.
- **No food items or macro spreadsheets**: No ingredient databases, barcode scanners, macro splits, or rigid meal plans.
- **Correlate intake with scale trends**: Pair daily meal totals, optional evening shakes, and training check-ins with bodyweight trends and weekly averages to see if your routine is actually moving the scale.
- **Local-first & zero setup friction**: Runs entirely in the browser with immediate `localStorage` persistence—no account, login wall, or backend required.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, Turbopack, Cache Components & Partial Prefetching) |
| UI Library | React 19 |
| Language | TypeScript 5 (`strict` mode) |
| Styling | Tailwind CSS v4 |
| Icons | Lucide React |
| Charts | Custom responsive SVG charts (`ResizeObserver`-backed) |
| Persistence | Browser `localStorage` (versioned JSON schema) |

---

## Complete Feature Overview

### 1. First-Time Onboarding
- Clean welcome screen (*"Your bulking journey starts here. No complicated tracking. Just a few simple daily check-ins."*) shown only on first launch or after an explicit data reset.
- Supports **Metric (`kg / cm`)** and **Imperial (`lb / ft·in`)** unit selection upfront.
- Collects optional baseline stats (**Height**, **Starting weight**, **Target weight**, **Daily calorie target**) with one-click skip support.
- Navigates directly to the **Today** dashboard after completion.

### 2. Today Dashboard (`/`)
Designed so you can open the app, log a meal or weight in 5–10 seconds, and close it:
- **Context Header**: BulkLog branding, time-aware greeting (*Good morning / Good afternoon / Good evening*), local calendar date, and a quick **Profile & Goals** shortcut.
- **Today's Meals with Individual Meal Budgets**: Interactive 4-card grid (**Breakfast**, **Lunch**, **Snacks**, **Dinner**) displaying approximate calories recorded, per-meal calorie target (derived from your daily calorie target and meal distribution when set), remaining / reached / exceeded status, a compact progress bar, and instant tap-to-log/edit modals.
- **Enhanced Meal Entry Modal**: Shows the meal target, already-recorded amount, and live-updating remaining calories as you type, alongside `+100 / +200 / +300 / +500` quick-add buttons, one-tap **Use last entry** (repeating the most recent prior entry for that meal), entry deletion, and non-restrictive over-budget confirmation (*Adjust amount* or *Save anyway* without ever clamping actual intake).
- **Daily Calorie Summary**: Live total calories recorded across all 4 meals with a horizontal progress bar. Displays remaining or surplus calories against your configured daily target—keeping daily totals independent of individual meal budgets—or an option to set a target without ever assuming a default for you.
- **Bodyweight Card**: Displays latest recorded weight, difference since the previous weigh-in entry, a `"Logged today"` indicator, empty-state guidance when no weigh-ins exist, and a quick `+ Log Weight` / `Edit Today's Weight` modal.
- **Evening Shake Reminder**: Lightweight optional daily check-in (*"Evening shake? Have you had your calorie shake today?"*) with **Yes, done** and **Not today** toggles.
- **Optional Training Check-in**: Simple 3-state selector (*"Did you train today?"* → **Trained**, **Rest day**, **Not recorded**) to correlate training consistency with weight trends.
- **Milestone Banner**: Surfaces a subtle banner linking to Progress whenever real recorded weigh-ins hit a milestone.

### 3. Progress & Analytics (`/progress`)
All charts, averages, insights, and milestones are computed strictly from real recorded user data—never populated with sample or placeholder numbers:
- **Bodyweight Progress Chart**:
  - Custom responsive SVG line chart with `7D`, `30D`, `3M`, `1Y`, and `All` date range filters.
  - KPI strip displaying **Current**, **Starting**, **Change**, and **Range**.
  - Overlays a smoothed **7-day rolling trend** line when at least 3 data points exist in range, plus a target reference line when within scale range.
  - Interactive pointer/touch scrubbing with floating tooltips.
- **Daily Calorie Intake Chart**:
  - Custom responsive SVG bar chart with `7D`, `30D`, and `3M` filters.
  - Shows average recorded daily calories across logged days, an optional **Daily Calorie Target** dashed reference line, and hover/tap tooltips with per-meal (`B / L / S / D`) breakdowns.
- **Weekly Weight Summary**:
  - Compares **This week's average** vs **Previous week's average** (`Mon–Sun`) and entry counts, clearly noting when more weigh-ins are needed for a reliable comparison.
- **This Week's Snapshot**:
  - Weekly overview of average recorded calories, total meals logged (`X / 28`), training sessions/rest days, and evening shakes completed.
- **Consistency Overview**:
  - 7-day (`Mon–Sun`) × 4-meal matrix visually showing logged vs missing slots (`"X of 28 meal entries logged this week"`).
- **Progress Insights & Milestones**:
  - Data-driven factual insights covering weekly weight trend changes, top meal logging consistency, week-over-week calorie differences, and habit check-ins (without claiming scale weight changes represent muscle gain).
  - Real-data milestones tracking progress toward **First 1 kg gained**, **+2 kg**, **+5 kg**, **+10 kg**, and **Target weight reached**.

### 4. History (`/history`)
- **Month Calendar Grid**: Navigate across months or jump to **Today**; each day cell highlights logged meals and weigh-ins with subtle indicator dots.
- **Recent Logged Days List**: Quick-jump list of your most recently logged days showing calorie totals and recorded weights.
- **Selected Day Inspector**: View, add, edit, or delete historical meal calories, weight entries, evening shake status, training check-ins, or delete an entire day's record with confirmation.
- All historical edits immediately recalculate Progress charts, weekly averages, insights, and milestones.

### 5. Profile & Settings (`/profile`)
- **Unit Preferences**: Instant switching between **Kilograms (`kg`) / Pounds (`lb`)** and **Centimetres (`cm`) / Feet & inches (`ft/in`)**. Underlying stored metric values remain untouched so toggling units never causes rounding drift.
- **Body Stats**: Manage **Height**, **Starting weight**, **Target weight**, and view **Current weight** automatically derived from your latest weigh-in.
- **Bulking Goals**: Configure an optional **Daily calorie target** and **Preferred weekly weight-gain rate** (% of bodyweight per week, with `0.25%`, `0.5%`, `0.75%`, `1.0%` presets and calculated weekly pace estimate). Includes a clear note that `0.5%/wk` is a steady-bulking pacing guide rather than a guaranteed muscle-growth rate.
- **Meal Calorie Distribution**: Customize how your daily calorie target is split across **Breakfast** (`25%`), **Lunch** (`30%`), **Snacks** (`15%`), and **Dinner** (`30%`) with stepper/input controls, live calorie previews, strict `100%` total validation, and one-click **Restore default** without altering historical intake records.
- **Fitness Connections (Android Companion Sync & Supabase)**:
  - BulkLog remains exclusively a browser-based Next.js web application. Because browsers cannot access Android **Health Connect**, **Samsung Health**, or **Google Fit** directly, synced activity and weight records arrive from a separate, minimal Android companion utility via BulkLog's authenticated backend endpoints (`POST /api/fitness/sync`, `GET /api/fitness/summary`).
  - Supports **Local-only mode** out of the box (clearly labelled when Supabase is unconfigured), or optional **Supabase** sign-in (`public.fitness_records` with Row Level Security in [supabase/migrations/001_fitness_sync.sql](supabase/migrations/001_fitness_sync.sql)), **Refresh Synced Data**, detected source summary, dashboard visibility toggle, and **Clear Cached Fitness Data**.
  - Full architecture, device setup, and companion API specifications in [docs/ANDROID_HEALTH_CONNECT.md](docs/ANDROID_HEALTH_CONNECT.md).
- **Data Management**:
  - **Export JSON**: Download a full versioned backup (`bulklog-backup-YYYY-MM-DD.json`).
  - **Export CSV**: Download chronological daily records (`bulklog-records-YYYY-MM-DD.csv`).
  - **Import JSON**: Restore from a JSON backup with strict schema validation and a confirmation dialog previewing the record count.
  - **Clear All Data**: Wipe all `localStorage` data after explicit confirmation and return to onboarding.

---

## Visual Design & UX

- **Dark Interface Palette**:
  - Primary background: `#101110`
  - Secondary surfaces / sidebar / mobile bar: `#181A18`
  - Cards & elevated inputs: `#202320`
  - Primary accent (progress, active states, positive deltas): `#B7F36B`
  - Primary text: `#F5F5F0` | Secondary text: `#969B94` | Borders: `#2A2E2A`
- **Responsive Navigation**: Persistent left sidebar on tablet/desktop (`md:` and up) and thumb-friendly bottom navigation bar on mobile.
- **Accessible Interactions**: Keyboard-friendly modals (`Escape` to close, auto-focused numeric fields, `Enter` to submit), inline validation, custom confirmation dialogs (no browser `alert`/`confirm`), and non-intrusive toast notifications.

---

## Project Structure

```text
src/
├── app/
│   ├── api/fitness/
│   │   ├── summary/route.ts        # GET authenticated synced fitness summary
│   │   └── sync/route.ts           # POST companion Health Connect ingestion API
│   ├── apple-icon.png              # Apple touch app icon
│   ├── favicon.ico                 # Classic favicon
│   ├── globals.css                 # Dark design tokens, scrollbar, modal/toast animations
│   ├── icon.svg                    # Vector app favicon
│   ├── layout.tsx                  # Root layout, BulkLogProvider & FitnessProvider
│   ├── page.tsx                    # Today dashboard route (/)
│   ├── progress/page.tsx           # Progress & analytics route (/progress)
│   ├── history/page.tsx            # History calendar & inspector route (/history)
│   └── profile/page.tsx            # Profile, goals, units & connections (/profile)
├── components/
│   ├── charts/
│   │   ├── CalorieBarChart.tsx     # Custom responsive SVG daily calorie bar chart
│   │   ├── FitnessBarChart.tsx     # Custom SVG synced Steps / Active kcal / Exercise chart
│   │   └── WeightLineChart.tsx     # Custom responsive SVG bodyweight & trend line chart
│   ├── history/
│   │   └── HistoryView.tsx         # Calendar + historical day editor
│   ├── layout/
│   │   └── AppShell.tsx            # Desktop sidebar, mobile bottom nav & onboarding gate
│   ├── modals/
│   │   ├── CalorieTargetModal.tsx  # Quick daily calorie target dialog
│   │   ├── MealModal.tsx           # Fast meal calorie add/edit/delete dialog
│   │   └── WeightModal.tsx         # Fast bodyweight add/edit/delete dialog
│   ├── onboarding/
│   │   └── OnboardingView.tsx      # First-time setup flow
│   ├── profile/
│   │   ├── FitnessConnectionsSection.tsx # Local-only / Supabase companion sync controls
│   │   └── ProfileView.tsx         # Units, body stats, goals & backup management
│   ├── progress/
│   │   ├── FitnessProgressSection.tsx # Companion-synced activity & recovery charts
│   │   └── ProgressView.tsx        # Charts, weekly summary, consistency, insights & milestones
│   ├── today/
│   │   ├── FitnessActivityCard.tsx # Compact Steps, Active kcal & weight-conflict card
│   │   └── TodayDashboard.tsx      # Main daily logging dashboard
│   └── ui/
│       ├── BrandMark.tsx           # Custom SVG BulkLog emblem
│       ├── Modal.tsx               # Accessible Modal & ConfirmDialog primitives
│       ├── PageSkeleton.tsx        # Hydration skeleton placeholder
│       └── ToastContainer.tsx      # Floating save/error toast notifications
├── context/
│   ├── BulkLogContext.tsx          # SSR-safe client state, localStorage sync & actions
│   └── FitnessContext.tsx          # Cloud sync state, cached fitness records & weight conflict resolution
├── lib/
│   ├── fitness/
│   │   ├── cloudConfig.ts          # Optional Supabase environment detection
│   │   ├── cloudSync.ts            # Same-origin /api/fitness/* client calls & retry queue
│   │   ├── normalization.ts        # Canonical Health Connect normalization & deduplication
│   │   ├── storage.ts              # bulklog_fitness_v1 & bulklog_cloud_session_v1 persistence
│   │   └── supabaseRest.ts         # Supabase Auth JWT verification & PostgREST helpers
│   ├── analytics.ts                # Pure analytics, trend math, consistency & insights
│   ├── dates.ts                    # Local YYYY-MM-DD calendar & DST-safe noon Date helpers
│   ├── storage.ts                  # Versioned localStorage persistence, validation & CSV/JSON export
│   └── units.ts                    # kg/lb and cm/ft·in conversion & formatting helpers
└── types/
    ├── bulklog.ts                  # Domain TypeScript types & meal category metadata
    └── fitness.ts                  # Companion Health Connect, daily summary & cloud session types

supabase/
└── migrations/
    └── 001_fitness_sync.sql        # public.fitness_records schema, unique constraint & RLS

docs/
└── ANDROID_HEALTH_CONNECT.md       # Web-only + independent Android companion API guide
```

---

## Data Architecture & Storage

- **Core Storage Key**: `bulklog_data_v1` (meals, manual weigh-ins, profile goals, and meal calorie splits).
- **Synced Fitness Cache Keys**: `bulklog_fitness_v1` (companion-imported activity & weigh-in cache plus manual-vs-imported conflict resolutions) and `bulklog_cloud_session_v1` (optional Supabase Auth session). Core food/manual weight tracking never touches or mixes with `bulklog_fitness_v1`.
- **Optional Cloud Table**: `public.fitness_records` (`supabase/migrations/001_fitness_sync.sql`) with unique deduplication constraint `(user_id, record_type, external_record_id)` and Row Level Security (`auth.uid() = user_id`).
- **Canonical Units**: Weights are stored in `kg`, heights in `cm`, activity energy in `kcal`, and workouts in `minutes`; display units (`weightUnit`, `heightUnit`) only transform rendered values and form inputs.
- **Local Calendar Safety**: Daily records are keyed by local `YYYY-MM-DD` dates (`formatLocalDateKey`) with date arithmetic anchored at local noon (`parseLocalDateKey`) to avoid UTC or Daylight Saving Time boundary bugs.
- **Empty Record Pruning**: Clearing all entries on a day automatically removes empty record shells so storage stays compact.
- **SSR & Hydration Safety**: `BulkLogContext` and `FitnessContext` use `useSyncExternalStore` to provide deterministic server output before hydrating `localStorage` and local dates on the client, plus `storage` event listeners to keep multiple open tabs synchronized.
- **Separate Food & Activity Totals**: Imported active calories burned are surfaced as movement context and never subtracted from daily meal calorie targets.

### Stored JSON Schema (`v1`)

```json
{
  "version": 1,
  "profile": {
    "heightCm": 175,
    "heightUnit": "cm",
    "weightUnit": "kg",
    "startingWeightKg": 55,
    "targetWeightKg": 62,
    "dailyCalorieTarget": 2600,
    "mealCalorieSplit": {
      "breakfast": 25,
      "lunch": 30,
      "snacks": 15,
      "dinner": 30
    },
    "preferredGainRatePct": 0.5,
    "onboardingCompleted": true,
    "createdAt": "2026-11-30T14:00:00.000Z",
    "updatedAt": "2026-11-30T14:00:00.000Z"
  },
  "records": {
    "2026-11-30": {
      "date": "2026-11-30",
      "meals": {
        "breakfast": 500,
        "lunch": 700,
        "snacks": null,
        "dinner": 850
      },
      "weightKg": 56.4,
      "weightLoggedAt": "08:15",
      "shakeStatus": "completed",
      "trainingStatus": "trained",
      "updatedAt": "2026-11-30T14:05:00.000Z"
    }
  }
}
```

---

## Getting Started

### Prerequisites
- Node.js `>= 20` (tested on Node `v24.20.0`)
- npm

### Installation & Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Create an optimized production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint across the codebase |
| `npx tsc --noEmit` | Run strict TypeScript type checking |
