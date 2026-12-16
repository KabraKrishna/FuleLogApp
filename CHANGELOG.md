# Changelog

Version lives in three places that must match: `sw.js` `CACHE_NAME`, the footer in `index.html`, and `README.md`.
2.9.x is used for fixes on `dev-3.0.0` until enhancement work starts.

## 2.9.5
- Removed all `backup.json` sample-data code. Dev mode (localhost, `?mode=dev`, or a null config) now starts with empty localStorage data.
- Removed `backup.json` from the service worker precache list. Its absence made the whole SW install fail, so offline caching never worked.
- Export now downloads `fuel-tracker-backup-YYYY-MM-DD.json` instead of `backup.json`.

## Before 2.9.5 (on dev-3.0.0, not versioned)
- Firebase config moved out of source into Vercel env vars (`fuelTrackerProConfig` for Production, `fuelTrackerDevConfig` for Preview), generated at build time into `firebase-config.js`.
- Added `firestore.rules` (for the Dev Firebase project) with per-user access, per-user caps, field validation, and verified-email requirement, plus emulator tests in `tests/`.
- Added CLAUDE.md.
