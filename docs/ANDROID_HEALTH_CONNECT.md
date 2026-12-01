# BulkLog — Android Health Connect Companion Sync & Backend API Guide

BulkLog is **exclusively a Next.js web application** for desktop and mobile browsers. It does **not** include Capacitor wrappers, Android Gradle projects, or APK builds in this repository.

Because ordinary web browsers **cannot** read Android **Health Connect**, **Samsung Health**, or **Google Fit** directly, synced activity and scale data arrives through an **independent Android companion sync utility** (developed/hosted separately outside this repository) that uploads permitted Health Connect records to BulkLog's authenticated Next.js backend.

---

## 1. Architecture Overview

```text
Samsung Health ──┐
                 ├──▶ Android Health Connect (on-device hub & deduplication)
Google Fit ──────┘
                          │
        Independent Android Companion Sync Utility
          (external app; not bundled in this repo)
                          │  HTTPS + Supabase Bearer JWT
                          ▼
        BulkLog Backend API (`POST /api/fitness/sync`)
                          │
                          ▼
        Supabase PostgreSQL (`public.fitness_records` + RLS)
                          ▲
                          │  HTTPS (`GET /api/fitness/summary`)
                          ▼
        BulkLog Next.js Web App (Desktop & Mobile Browsers)
              ├── Cloud-synced view (`FitnessContext` + `bulklog_fitness_v1`)
              └── Local-only fallback when Supabase is not configured
```

### Core Design Guardrails
- **Browser limitation respected**: BulkLog never attempts to invoke Android Health Connect APIs from client-side browser JavaScript.
- **Decoupled storage**: Core meal logs and manual weight tracking live in `bulklog_data_v1`. Companion-imported fitness records cache separately in `bulklog_fitness_v1` (`src/lib/fitness/storage.ts`), with Supabase session tokens in `bulklog_cloud_session_v1`.
- **Food and activity calories remain separate**: Imported `active_calories` give movement context on **Today** and **Progress** and are **never** subtracted from your daily meal calorie target.
- **Manual weight protection**: Imported weigh-ins never overwrite manual weights silently. When both exist on the same local calendar day and differ by at least `0.05 kg`, the **Today** dashboard asks you to explicitly choose **Keep Manual** or **Use Imported**.

---

## 2. Device Setup (End-User Android Prerequisites)

Before any independent Android companion app can read unified activity or weight data, the user's Android phone must connect **Samsung Health** and/or **Google Fit** to **Health Connect**:

### A. Install or Open Health Connect
- **Android 14+ (One UI 6+ / Pixel Android 14+)**: Health Connect is built into Android Settings (`Security and privacy` → `Privacy` → `Health Connect`, or search **Health Connect** in Settings).
- **Android 9–13**: Install **Health Connect by Android** (`com.google.android.apps.healthdata`) from the Google Play Store.

### B. Connect Samsung Health to Health Connect
1. Open **Samsung Health** on the Android device.
2. Go to **Menu (⋮)** → **Settings**.
3. Open **Connected services** / **Health Connect**.
4. Enable sharing with **Health Connect** for **Steps**, **Active calories / Activity**, **Weight**, and **Workouts / Exercise**.

### C. Connect Google Fit to Health Connect
1. Open **Google Fit**.
2. Go to **Profile** → **Settings** (gear icon).
3. Enable **Sync Fit with Health Connect**.
4. Grant permissions for **Steps**, **Energy expended**, **Weight**, and **Exercise**.

> **Note**: Google has deprecated legacy Google Fit REST APIs in favor of Android Health Connect. Syncing both Samsung Health and Google Fit into Health Connect lets Android aggregate multi-source step and calorie streams before a companion uploads them.

---

## 3. Supabase Database & Environment Setup

### Local-Only Mode (Default)
When `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are unset, the BulkLog web app runs cleanly in **Local-only mode** (clearly labelled in **Profile → Fitness Connections**). Meal logging, weight tracking, budgets, and charts work normally with zero backend setup, and `/api/fitness/*` routes return HTTP `503`.

### Enabling Cloud Sync
1. Run the SQL migration in [supabase/migrations/001_fitness_sync.sql](../supabase/migrations/001_fitness_sync.sql) inside your **Supabase SQL Editor**:
   - Creates `public.fitness_records` (`id`, `user_id`, `record_type`, `value`, `unit`, `start_time`, `end_time`, `source_app`, `source_device`, `external_record_id`, `synced_at`, `title`).
   - Adds a unique constraint on `(user_id, record_type, external_record_id)` so repeated companion uploads upsert idempotently without duplicating data.
   - Enables **Row Level Security (RLS)** scoped strictly to `auth.uid() = user_id`.
2. Copy `.env.local.example` to `.env.local` and configure your Supabase project values:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   ```
   > Never place a `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` environment variables or client-side code.
3. Users can sign in inside BulkLog via **Profile → Fitness Connections** using their Supabase account email and password, and sign into the same Supabase account in the external Android companion.

---

## 4. Companion Backend API Contracts

All fitness sync endpoints verify the caller's Supabase access token on the server before reading or writing data.

### Authentication Header
```http
Authorization: Bearer <supabase_user_access_token>
Content-Type: application/json
```
- **Missing or invalid Bearer token**: returns `401`.
- **Supabase not configured on server**: returns `503`.

---

### `POST /api/fitness/sync`

Used by an external Android companion utility to upload normalized or raw Health Connect records for the authenticated user.

#### Request Body
```json
{
  "records": [
    {
      "record_type": "steps",
      "value": 8420,
      "unit": "steps",
      "start_time": "2026-12-01T00:00:00Z",
      "end_time": "2026-12-01T23:59:59Z",
      "source_app": "Samsung Health",
      "source_device": "Galaxy Watch",
      "external_record_id": "hc_steps_2026-12-01",
      "title": null
    },
    {
      "record_type": "active_calories",
      "value": 340,
      "unit": "kcal",
      "start_time": "2026-12-01T00:00:00Z",
      "end_time": "2026-12-01T23:59:59Z",
      "source_app": "Samsung Health",
      "source_device": null,
      "external_record_id": "hc_active_kcal_2026-12-01"
    },
    {
      "record_type": "weight",
      "value": 64.8,
      "unit": "kg",
      "start_time": "2026-12-01T07:30:00Z",
      "end_time": "2026-12-01T07:30:00Z",
      "source_app": "Google Fit",
      "source_device": "Smart Scale",
      "external_record_id": "hc_weight_9a1b2c"
    },
    {
      "record_type": "exercise",
      "value": 52,
      "unit": "minutes",
      "start_time": "2026-12-01T17:00:00Z",
      "end_time": "2026-12-01T17:52:00Z",
      "source_app": "Samsung Health",
      "source_device": null,
      "external_record_id": "hc_exercise_f4e5d6",
      "title": "Strength Training"
    }
  ]
}
```

#### Field Specification (`RawHealthConnectRecord` in `src/types/fitness.ts`)
| Field | Type | Description |
| --- | --- | --- |
| `record_type` | `'steps' \| 'active_calories' \| 'weight' \| 'exercise'` | Supported Health Connect category |
| `value` | `number` | Numeric measurement (non-negative; positive for `weight`) |
| `unit` | `string` | Normalized server-side to `'steps'`, `'kcal'`, `'kg'`, or `'minutes'` |
| `start_time` | `string` | ISO-8601 timestamp (converted to UTC ISO-8601 server-side) |
| `end_time` | `string` | ISO-8601 timestamp (converted to UTC ISO-8601 server-side) |
| `source_app` | `string` | Originating app label (e.g. `Samsung Health`, `Google Fit`) |
| `source_device` | `string \| null` | Device model or `null` |
| `external_record_id` | `string` | Stable Health Connect record ID or daily bucket key for idempotency |
| `title` | `string \| null` | Optional workout title (for `exercise` sessions) |

#### Companion Guidance for Duplicate Prevention
1. Read daily **Steps** and **Active Calories** using Health Connect's `aggregateGroupByPeriod` (`Period.ofDays(1)`) in the user's local timezone so Health Connect natively merges overlapping Samsung Health and Google Fit streams before upload.
2. Assign stable `external_record_id` values (for example `hc_steps_YYYY-MM-DD` for daily step aggregates and Health Connect's `metadata.id` for discrete weight/exercise entries) so repeated syncs upsert cleanly instead of inserting duplicates.
3. Convert or preserve timezone offsets as valid ISO-8601 timestamps so the server normalizes everything consistently to UTC while BulkLog groups summaries into the browser's local `YYYY-MM-DD` dates (`src/lib/fitness/normalization.ts`).
4. Do not request `READ_HEALTH_DATA_IN_BACKGROUND` unnecessarily if a foreground-only companion utility meets your workflow.

---

### `GET /api/fitness/summary`

Called by the BulkLog web frontend (after Supabase sign-in or when clicking **Refresh Synced Data**) to fetch synchronized records and daily summaries.

#### Query Parameters (Optional)
- `startTimeIso` — UTC ISO-8601 lower bound
- `endTimeIso` — UTC ISO-8601 upper bound

#### Response Body (`200 OK`)
```json
{
  "records": [ "...FitnessRecord[]" ],
  "summaries": [ "...FitnessDailySummary[]" ],
  "retrievedAt": "2026-12-01T15:30:00.000Z"
}
```
Each `FitnessDailySummary` (`date` in local `YYYY-MM-DD`) provides `steps`, `stepsSource`, `activeCaloriesKcal`, `activeCaloriesSource`, `latestWeightKg`, `latestWeightTime`, `latestWeightSource`, `exerciseMinutes`, `exerciseCount`, and `exerciseSources`.

---

## 5. Verification Checklist

- [ ] **Local-only fallback**: With `.env.local` unset, confirm **Profile → Fitness Connections** clearly shows **Local-only mode**, `/api/fitness/summary` returns `503`, and existing meal/weight tracking continues working.
- [ ] **Auth enforcement**: With Supabase configured, confirm `POST /api/fitness/sync` and `GET /api/fitness/summary` reject unauthenticated requests with `401`.
- [ ] **Idempotent companion upload**: Send identical `records` payloads twice to `POST /api/fitness/sync`; verify `public.fitness_records` contains no duplicate rows for `(user_id, record_type, external_record_id)`.
- [ ] **Multi-source deduplication**: Upload overlapping Samsung Health and Google Fit intervals/daily buckets and confirm daily totals are not double-counted.
- [ ] **Weight conflict protection**: When a companion uploads a weight that differs from a manual entry on the same local day by `>= 0.05 kg`, verify **Today** preserves the manual weight and offers **Keep Manual** / **Use Imported**.
- [ ] **Visibility & cache clearing**: Toggle synced fitness data visibility off/on and test **Clear Cached Fitness Data** in **Profile → Fitness Connections**; verify core `bulklog_data_v1` meal and weight entries are unaffected.
