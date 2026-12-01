# BulkLog — Android Health Connect & Cloud Sync Guide

This guide covers the Android Capacitor wrapper, native Kotlin Health Connect bridge, Samsung Health / Google Fit setup, optional Supabase cloud synchronization, and device testing instructions.

---

## 1. Architecture Overview

```text
Samsung Health ──┐
                 ├──▶ Android Health Connect (on-device hub & deduplication)
Google Fit ──────┘
                          │
                 Native Kotlin Bridge (`HealthConnectPlugin.kt`)
                          │
                      Capacitor 8 (`com.bulklog.app`)
                          │
                  BulkLog Next.js UI (`out/` static export)
                          │
             ┌────────────┴────────────┐
             ▼                         ▼
    Local-Only Mode           Supabase Cloud Sync (Optional)
 (`bulklog_fitness_v1`)      (Auth + PostgreSQL + RLS + /api/fitness/*)
```

- **Decoupled storage**: BulkLog's core meals and manual weight records (`bulklog_data_v1`) remain untouched. Imported fitness data lives in `bulklog_fitness_v1` (`src/lib/fitness/storage.ts`).
- **Separate food & activity calories**: Imported active calories burned are never subtracted from your daily meal calorie targets.
- **No silent weight overwrites**: Imported weigh-ins never overwrite manual weights automatically. If both exist on the same local day and differ by `>= 0.05 kg`, Today surfaces an explicit comparison letting you choose **Keep Manual** or **Use Imported**.

---

## 2. Android SDK & Build Requirements

| Requirement | Version / Setting |
| --- | --- |
| Minimum Android SDK | `minSdk = 26` (Android 8.0 Oreo — Health Connect requirement) |
| Compile / Target SDK | `compileSdk = 37`, `targetSdk = 37` (supports Android 14/15/16+ system Health Connect) |
| Android Gradle Plugin | `9.4.1` (built-in Kotlin support; do not apply legacy `kotlin-android` plugin) |
| Gradle Wrapper | `9.8.2` |
| JDK | **JDK 21** (`JavaVersion.VERSION_21` / `JvmTarget.JVM_21`) |
| Health Connect SDK | `androidx.health.connect:connect-client:1.1.0` |

---

## 3. Permissions & Privacy Model

Declared in `android/app/src/main/AndroidManifest.xml` (foreground-only):

- `android.permission.health.READ_STEPS`
- `android.permission.health.READ_ACTIVE_CALORIES_BURNED`
- `android.permission.health.READ_WEIGHT`
- `android.permission.health.READ_EXERCISE`
- `android.permission.INTERNET` (only used when Supabase cloud sync is configured)

**Privacy guardrails:**
- Background health read permission (`READ_HEALTH_DATA_IN_BACKGROUND`) is **not** requested. All reads are foreground user-initiated syncs.
- Only enabled record types are requested when connecting.
- `PermissionsRationaleActivity` is registered for both Android 13 (`androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`) and Android 14+ (`android.intent.action.VIEW_PERMISSION_USAGE` + `HEALTH_PERMISSIONS` category).
- Health Connect's 30-day default historical read window is respected cleanly.

---

## 4. Duplicate Prevention & Normalization

1. **Daily Steps & Active Calories**: Read via Health Connect `aggregateGroupByPeriod` with `LocalDateTime` day buckets (`Period.ofDays(1)`) in the device's local timezone (`ZoneId.systemDefault()`). Health Connect natively merges/prioritizes overlapping step and calorie streams across Samsung Health, Google Fit, and device sensors so totals are never double-counted.
2. **Body Weight & Exercise Sessions**: Read via paginated `ReadRecordsRequest` (`pageSize = 200`, looping `pageToken`) and normalized into canonical `kg`, `kcal`, `steps`, `minutes`, and UTC ISO-8601 timestamps (`src/lib/fitness/normalization.ts`).
3. **Client-side Defense-in-Depth**: Records are merged idempotently by `${record_type}::${external_record_id}`. Overlapping multi-source intervals/sessions are deduplicated rather than summed together.

---

## 5. Device Setup: Health Connect, Samsung Health & Google Fit

### A. Install or Enable Health Connect
- **Android 14+ (One UI 6+ / Pixel Android 14+)**: Health Connect is built into Android Settings → **Security and privacy → Privacy → Health Connect** (or search **Health Connect** in Settings).
- **Android 9–13**: Install **Health Connect by Android** (`com.google.android.apps.healthdata`) from the Google Play Store. BulkLog also provides a direct **Install Health Connect** button in **Profile → Fitness Connections** when unavailable.

### B. Connect Samsung Health to Health Connect
1. Open **Samsung Health** on your Samsung phone.
2. Tap the **Menu (⋮)** → **Settings**.
3. Scroll to **Connected services** / **Health Connect**.
4. Enable sharing with **Health Connect** and grant permissions for **Steps**, **Active calories / Activity**, **Weight**, and **Workouts / Exercise**.

### C. Connect Google Fit to Health Connect
1. Open **Google Fit**.
2. Go to **Profile** → **Settings** (gear icon).
3. Enable **Sync Fit with Health Connect**.
4. Grant read/write permissions for **Steps**, **Energy expended**, **Weight**, and **Exercise**.

> **Note on Google Fit**: Google has deprecated parts of legacy Google Fit REST APIs in favor of Health Connect on Android. On supported devices, connecting Google Fit to Health Connect lets Health Connect serve as the single unified source alongside Samsung Health.

---

## 6. Cloud Synchronization (Supabase)

### Local-Only Mode (Default)
If `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are not set, BulkLog runs in **Local-only mode** (clearly labelled in **Profile → Fitness Connections**). All imported fitness data stays on-device in `localStorage` (`bulklog_fitness_v1`).

### Enabling Cloud Sync with Supabase
1. Create a Supabase project and run the SQL migration in `supabase/migrations/001_fitness_sync.sql` inside the **Supabase SQL Editor**.
   - Creates `public.fitness_records` with unique idempotency constraint `(user_id, record_type, external_record_id)` and strict **Row Level Security (`auth.uid() = user_id`)**.
2. Copy `.env.local.example` to `.env.local` and fill in:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
   # Optional: set only if deploying a hosted Next.js server for Capacitor to call /api/fitness/*
   NEXT_PUBLIC_FITNESS_API_URL=
   ```
   > Never place `SUPABASE_SERVICE_ROLE_KEY` in `NEXT_PUBLIC_*` or frontend files.
3. For server-hosted web deployments, BulkLog exposes authenticated Next.js endpoints:
   - `POST /api/fitness/sync`
   - `GET /api/fitness/summary`
   For standalone Capacitor mobile builds without a custom server URL, BulkLog uploads directly to Supabase PostgREST using the authenticated user's JWT and RLS policies.

---

## 7. Building & Running the Android App

### Prerequisites
- Node.js `>= 20`
- **JDK 21** installed and `JAVA_HOME` configured
- **Android Studio** (or Android SDK Command-line Tools) with `ANDROID_HOME` / `platform-tools` (`adb`) configured

### Build Steps
```bash
# 1. Install dependencies
npm install

# 2. Export static Next.js bundle (out/) for Capacitor
npm run build:capacitor

# 3. Sync web assets & plugins to Android project
npx cap sync android

# 4. Open in Android Studio or build debug APK from CLI
npx cap open android
# OR inside android/:
cd android
./gradlew assembleDebug
```

### Installing & Testing on a Real Samsung Phone
1. Enable **Developer options** and **USB debugging** on your Samsung phone.
2. Connect via USB and confirm with `adb devices`.
3. Run `./gradlew installDebug` (or press **Run** in Android Studio).
4. In BulkLog on the phone, go to **Profile → Fitness Connections**:
   - Confirm Health Connect status shows **Health Connect Available**.
   - Select desired data types and tap **Connect Health Connect**.
   - Grant permissions in the Health Connect system sheet and verify **Today** & **Progress** update after syncing.

---

## 8. Physical Device Test Matrix

Run and verify all scenarios below on an Android device before shipping:

- [ ] **Health Connect unavailable**: Test on Android <14 without Health Connect installed; verify `NOT_INSTALLED` state and Play Store prompt.
- [ ] **Samsung Health only**: Grant permissions, walk/log weight in Samsung Health, tap Sync Now, verify steps/active kcal/weight appear.
- [ ] **Google Fit only**: Repeat with Google Fit as source.
- [ ] **Both Samsung Health + Google Fit connected**: Verify Health Connect aggregation prevents double-counting steps/calories.
- [ ] **Partial permissions**: Grant only `Steps` and deny `Weight`; verify `Steps` syncs cleanly and `Weight` shows `Denied`.
- [ ] **All permissions denied**: Verify graceful message and zero imported records.
- [ ] **Permission revoked after connection**: Revoke a permission in Android Settings → Health Connect, reopen BulkLog, verify status updates and sync handles revocation safely.
- [ ] **No records available**: Test empty Health Connect range and confirm empty states appear without fake values.
- [ ] **Repeated synchronization**: Tap Sync Now multiple times; verify no duplicate records in LocalStorage or Supabase.
- [ ] **Timezone change**: Verify local-day summaries match the device's current timezone while stored timestamps remain UTC.
- [ ] **Offline synchronization**: Disable network, sync Health Connect locally, verify pending queue increments, re-enable network, and tap **Push Pending**.
- [ ] **Manual vs imported weight conflict**: Log manual weight on Today different from imported Health Connect weight; verify manual weight is preserved and user can choose **Keep Manual** or **Use Imported**.
- [ ] **Cloud sync failure**: Test invalid/expired token or unreachable backend; verify local records remain safe and queued for retry.
