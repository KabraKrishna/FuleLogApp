# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Fuel Tracker Pro: a static, no-build PWA for logging a vehicle's fuel fills and service costs, with reminders, trend charts, and Firebase (Google or Email/Password Auth + Firestore) cloud sync. Current release is in `CHANGELOG.md`. 3.0.0 was the redesign; 3.0.1 added gas station / service center, entry time and bug fixes; 3.1.0 added receipt scanning, in-app messages and the MPG drop alert.

## Working rules from the owner

- Do not assume. When intent, data semantics, or deployment behavior is unclear, ask before acting.
- Act as a skeptical subject-matter expert: point out flaws in the existing design and in requests instead of agreeing by default.
- One PR per item into the active development branch. The owner tests each on its Vercel Preview and merges it.

## Commands

There is no `package.json` or linter. The only automated tests are the Firestore rules tests. Everything is plain HTML/JS loaded from CDNs. The only build step is generating `firebase-config.js`.

```bash
npx serve . -l 4173                          # serve locally (no firebase-config.js -> dev mode)
# open http://localhost:4173/?mode=dev
node scripts/generate-firebase-config.js     # writes a null config unless VERCEL_ENV is production or preview
npx firebase emulators:exec --only firestore --project demo-fuel \
  "node tests/firestore-rules.test.mjs firestore.rules dev"   # rules tests (dev|prod); needs firebase-tools, @firebase/rules-unit-testing, firebase, Java
```

The rules test is one script with no filter, so it always runs whole. Install its packages in a scratch directory and copy the script there (symlinks break module resolution). firebase-tools 15+ needs a newer Java than 21; use `firebase-tools@14` there.

Verification is manual, via the release checklist in `README.md`. Do not claim a change is tested unless you ran it in a browser.

## Architecture

Almost all logic lives in one file, `index.html` (~3,300 lines): markup, Tailwind (CDN) styling, and a single `<script type="module">` holding state, services, calculations, and rendering.

**Two backends behind one interface.** `const Service = IS_DEV_MODE ? MockService : FirebaseService` (both expose `login`, `saveLog`, `saveVehicle`, `saveReminder`, `delete*`, etc.). UI code calls `Service.*` only.
- `IS_DEV_MODE` is true on `localhost`, `127.0.0.1`, when `firebase-config.js` sets `null`, or on any URL with `?mode=dev`, including production. Dev mode skips auth, skips service worker registration, and stores data in `localStorage` (`dev_mode_data`), starting empty. The dev user is not the primary user, so dev mode has the per-user caps and hides JSON backup/restore.
- Firebase mode writes to `artifacts/${APP_ID}/users/${uid}/{vehicles,logs,reminders,messagingRegistrations}`. `APP_ID = 'fuel-tracker-v1'` unless a global `__app_id` exists (none does). Changing `APP_ID` orphans all existing user data.

**Firebase config comes from Vercel, never from source.** Two Vercel env vars hold the config as JSON strings: `fuelTrackerProConfig` (Production scope, production Firebase project) and `fuelTrackerDevConfig` (Preview scope, separate Dev Firebase project). `scripts/generate-firebase-config.js` (the `buildCommand` in `vercel.json`) writes `firebase-config.js`, which sets `self.FIREBASE_CONFIG`, `self.APP_PRIMARY_UID` and `self.APP_ENV` (`production` shows "PRO" in the header, anything else "DEV"). It is gitignored and loaded by `index.html` (classic `<script>` before the module) and by both service workers (`importScripts`).
- `VERCEL_ENV=production` uses the prod var; `preview` uses the dev var and never reads the prod one (it fails if the dev config's `projectId` equals the prod one); anything else writes `null`. The build fails if the needed var is empty, not JSON, or missing required keys. Preview must never use production credentials.
- In `index.html`: config object -> Firebase; `null` -> dev mode; file missing on a non-local host -> error banner and no `Service.init()` (never silently fall back to local-only data).
- `sw.js` fetches `firebase-config.js` network-first so a changed env var reaches installed PWAs.

**Sign-in.** Google popup or Email/Password (`window.emailSignIn/emailSignUp/resetPassword`). `onAuthStateChanged` routes unverified Email/Password users to `#verifyEmailPanel` instead of `onUserLoggedIn`; `refreshVerification()` reloads the user and forces a new ID token so the rules see `email_verified`.

**Write errors.** `withWriteErrorReporting()` wraps every `Service.save*/delete*`: shows a readable reason in a toast, then rethrows a marked error so callers stop. Firestore write promises resolve only once the server acknowledges, so `settleWrite()` stops waiting after 2.5 s (0.3 s offline) and lets the caller continue; a later rejection still shows a toast. Code after `await Service.save*()` therefore means "applied on this phone", not "stored on the server". Listener errors show `showDataError()`'s toast.

**Messages.** Never use the browser's `alert`, `confirm` or `prompt` (owner decision). Use `await askUser({...})` for a question (native `<dialog>`; false when dismissed; put `focus` on the safe button), `showToast({...})` for a notice (`danger` stays until dismissed), and `setFieldError()` / `showFormErrors()` for form mistakes. Code after `askUser` runs later, so read `appState` values you depend on before it or recheck them. `bodyHTML` must be escaped by the caller.

**State and render loop.** A single mutable `appState` (`vehicles`, `logs`, `reminders`, `activeVehicle`). Firestore `onSnapshot` listeners (or `MockService.triggerListeners`) replace arrays wholesale and call `window.render()`, which recomputes every metric and re-renders every tab from scratch. Inline `onclick` handlers call functions attached to `window`.

**Data model and sanitizers.** `sanitizeVehicle`, `sanitizeLog`, `sanitizeReminder`, and `normalizeImportData` define the canonical shape. Export uses `schemaVersion: 2`. Logs are `type: 'fuel'` (`gallons`, `price`, `isPartial`) or `type: 'service'` (`serviceType`, `serviceCost`). Both types may have `place` (gas station or service center), `placeDomain` (logo lookup) and `time` (`HH:MM`), added in 3.0.1. Older logs lack them: `getEntryPlaceTime()` supplies the defaults on read and flags them, and defaults are never written to storage. Imports drop logs/reminders whose `vehicleId` is not in the backup. Any schema change must update the sanitizers, export, CSV export, and restore together.

**Place dropdown.** `renderPlaceList()` searches past places, then `placeBrands` in memory, then `Service.searchBrands()` only on a miss or on "Search more brands" (3+ letters, 500 ms pause, answers cached in localStorage). `placeBrands` comes from the Firestore document `brands/us` (string field `list` = the text of `brands.json`), read once a day; the shipped `brands.json` is the fallback. Owner decision: keep API calls and Firestore reads minimal. `api/brand-search.js` holds the Logo.dev secret key. Logos load from `img.logo.dev` by domain with the public key (`self.LOGO_DEV_KEY`, from the build script); `sw.js` keeps them in their own 30-day cache and stores only answers it can confirm are real logos.

**Server code** is two Vercel functions, `api/brand-search.js` and `api/scan-receipt.js`. Both verify the Firebase ID token through `api/_auth.js` (no dependencies).

**Receipt scan (3.1.0).** `openScan()` -> `renderScan()` (states pick, crop, sending, other, error) -> `Service.scanReceipt()` -> `api/scan-receipt.js` -> Gemini (`geminiApiKey`, free tier) -> `fillFormFromReceipt()`, which fills the entry form, marks doubtful fields (`data-check`) and never saves. Owner decisions: free model only, crop step before anything is sent, photo and receipt text never stored or logged, primary user only in production (enforced on the server, `canScanReceipts()` only hides the button). The function treats Gemini's answer as untrusted and nulls impossible values. Dev mode returns `SAMPLE_RECEIPTS`.

**MPG math** (`getCalculatedHistory` and the stats block in `window.render`): fuel logs are sorted by odometer, and MPG is only computed full-fill to full-fill, summing gallons of the partial fills between them. Everything before the first full fill is a baseline with no MPG. "Cost per mile" on the dashboard is fuel cost only, not service. Units are hard-coded as US gallons, miles, and dollars.

**MPG drop alert** (`getMpgDrop`): latest full tank at least 20% below the pooled average of the previous 5 (minimum 4). Computed on render, nothing stored, no dismiss (owner decision).

**Reminders.** Four default templates (`DEFAULT_REMINDER_TEMPLATES`) are seeded per vehicle, disabled. A reminder's status comes from the most recent service log whose `serviceType` string exactly equals the reminder's `name`. Renaming a service type or template breaks that link.

**Backup/restore** is primary-user only (`canUseBackupRestore()`), because backups use random ids that the caps reject. **Restore** (`restoreFirebaseData`) deletes docs not in the backup and writes the rest in chunks of 450 batched ops. It is not atomic across chunks.

## Design system (3.0.0)

- Colours are CSS variables in the `<style>` block (`:root` light, `.dark` dark): navy base `#060A16`, electric blue accent `#4C8DFF`/`#7DB2FF`, amber only for warnings, violet for service. Tailwind's `gray` and `blue` scales are remapped to match in `tailwind.config`, so remaining `gray-*`/`blue-*` classes follow the palette.
- Utilities: `.glass` (cards, chrome), `.glass-sheet` (sheets, dialogs), `.accent-fill` (primary action, active state), `.num` (Space Grotesk tabular numbers), `.lbl` (small caps label), `.ic` (icon sized by font-size).
- Theme: `themePreference` in localStorage = `auto|dark|light`, default `dark`. A `<head>` script applies it before paint; `applyTheme()` keeps the class, `theme-color` meta and the Settings switch in sync.
- Icons: no icon font. `icon(name, classes)` returns `<svg class="ic"><use href="#l-name"/></svg>` from the line sprite inlined at the top of `<body>` (copy of `assets/fuel-icons-line.svg`). Add a glyph to both. Larger filled icons and illustrations are `<img>` files from `assets/icons/` and `assets/illustrations/`; add each one the app uses to `OPTIONAL_ASSETS` in `sw.js` so it works offline.

## Duplicated values to keep in sync

- Icon sprite: `assets/fuel-icons-line.svg` and its inline copy in `index.html`.
- Text limits: `TEXT_LIMITS` and `maxlength` in `index.html`, and `optStr` sizes in `firestore.rules` (notes 500, vehicle name 60).
- Service types: the `#serviceType` options in `index.html` and `SERVICE_TYPES` in `api/scan-receipt.js`.
- Brand list: `brands.json` and the live `brands/us` documents (Dev and production), pasted by hand in the console.
- Release version: `sw.js` `CACHE_NAME` (`fuel-tracker-vX.Y.Z`), the footer text in `index.html`, `README.md`, and a `CHANGELOG.md` entry. Bump `CACHE_NAME` on every release, or installed PWAs keep serving old assets.
- Firebase SDK version (`11.6.1`): imports in `index.html`, `importScripts` in both service workers, and `OPTIONAL_ASSETS` in `sw.js`.

## Service workers and push

`sw.js` is the only registered worker. It precaches `CORE_ASSETS` with `cache.addAll`, which fails the whole install if any entry is missing. `sw.js` also initializes Firebase Messaging, and `getToken` is given its registration, so `firebase-messaging-sw.js` is not referenced by the app. Push token registration needs `FIREBASE_MESSAGING_VAPID_KEY` in `index.html`, which is currently empty. Scheduled push delivery needs a backend, which does not exist in this repo.

## Deployment and branches

- Deployed on Vercel (Framework Preset: Other, output directory is the repo root). Env vars are set in the Vercel dashboard, not `vercel.json`; see Architecture.
- Access model: Google, or Email/Password with a verified email (`email_verified` checked in rules); `firestore.rules` limits each user to `artifacts/{appId}/users/{their uid}/` and the four known collections, and requires each doc's `id` field to equal its doc id. The repo copy of the rules, on every branch including `main`, is the Dev Firebase project version: `isPrimary()` returns `false`, so every user is capped. Production runs the same rules with the primary uid in `isPrimary()` (published 2026-12-17). **When publishing rules to production, restore that uid (see the comment in `firestore.rules`) or the owner loses full access; never run `firebase deploy` against production with the repo copy.** With a primary, that uid is unlimited; every other user is capped by fixed slot ids, because rules cannot count documents: 1 vehicle (`v0`), 10 logs (`log0`..`log9`), 6 reminders (`rem0`..`rem5`), 2 push devices (`push0`..`push1`). The app allocates those ids via `allocateId()` / `SLOT_LIMITS` in `index.html`, which must mirror `withinQuota()` in the rules. The app's notion of the primary user is `self.APP_PRIMARY_UID`, written by the build script from the Production-only env var `fuelTrackerPrimaryUid`; it must equal the uid in the prod `isPrimary()`. Every write is also field-validated (`validDoc` in `firestore.rules`): only known fields, correct types, bounded sizes. **Any schema change requires a rules change (owner decision: strict validation).** Order matters: adding a field -> publish rules first, then deploy the app; removing a field -> deploy the app first, wait a few days for installed PWAs to update, then tighten the rules; renaming -> add new, migrate, drop old. Update `tests/firestore-rules.test.mjs` with it. Rules are deployed by hand in the Firebase console, so the repo copy can drift from what is live; confirm with the owner.
- Active development branch: `dev-3.1.0` (merges to `main`, which deploys production, after the release checklist in `README.md`).
- `firebase.json` exists only to point the Firestore emulator and `firebase deploy` at `firestore.rules`. No hosting config, no CI.
