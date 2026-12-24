# Fuel Tracker Pro

Fuel Tracker Pro is a lightweight PWA for tracking vehicle fuel, service history, reminders, ownership cost, and trend insights. It is built as a static web app with Firebase support for authenticated cloud sync.

## Current Release

**Version:** `v3.1.0` (see `CHANGELOG.md`)

## Key Features

- **Home**
  - Average MPG gauge, last tank, cost per mile, odometer
  - Spent this month (fuel and service), with the average month
  - Trends chart with three views: MPG, Spend, Price per gallon
  - Upcoming service and a first-run prompt when there is no car yet

- **Add entries** (the **+** button)
  - Fuel pump display: odometer, TOTAL / GALLONS / PRICE (any two give the third), Full tank / Partial, live tank MPG
  - Service chips, odometer, cost, note; tells you which reminder it will reset
  - Gas station or service center: searchable dropdown with brand logos (past places, brand list, Logo.dev search), or any typed name
  - Time of the entry
  - Scan receipt: photo, crop, then Google Gemini reads the values and fills in the form; you check it and save
  - Date pill, validation and odometer-order warnings

- **Timeline**
  - Entries grouped by month; type chips and search
  - Each row shows the gas station or service center with its logo (or initials), date and time; older entries show a default until you set one
  - Tap a row for a receipt sheet with edit and delete

- **Garage** (Garage and Settings in one screen)
  - Swipeable car cards; the selected car is the active car everywhere
  - Info button opens a sheet with details, edit and delete; the Add card opens the new-car form
  - Tabs: Preferences (theme, install, push), Data (CSV; JSON backup/restore for the primary user only) and Service (reminders with progress rings)
  - NHTSA vPIC year/make/model dropdowns, masked plate and VIN, VIN copy

- **Alerts** (bell on Home and Timeline)
  - Bottom sheet with Needs attention and For your info, each with an action button
  - Reminders use matching service entries; default reminders are seeded per car, disabled

- **Look and feel**
  - Dark-first glass design, electric blue accent, light mode, theme Auto/Dark/Light
  - Floating bottom bar (Home, Timeline, Garage) that shrinks while you scroll down
  - Filled icon and illustration library under `assets/`

- **PWA**
  - Manifest, service worker cache, offline assets
  - Firebase Messaging scaffold (push needs a backend scheduler, see Firebase Notes)

## Project Structure

| File | Purpose |
|---|---|
| `index.html` | Main application UI, state, rendering, validation, Firebase integration |
| `sw.js` | PWA service worker and cache versioning |
| `firebase-messaging-sw.js` | Firebase Cloud Messaging background notification handler |
| `manifest.json` | PWA metadata |
| `brands.json` | Common US gas stations and service centers; also the text for the Firestore document `brands/us` |
| `api/brand-search.js` | Vercel function: Logo.dev brand search for signed-in users (keeps the secret key on the server) |
| `api/scan-receipt.js` | Vercel function: reads a receipt photo with Google Gemini (keeps the key on the server) |
| `api/_auth.js` | Firebase sign-in check shared by both functions |
| `icon-192.png` | PWA icon |
| `icon-512.png` | PWA icon |
| `assets/fuel-icons-line.svg` | Line glyph sprite (16-24px UI icons); inlined in `index.html`, keep both in sync |
| `assets/fuel-icons.svg`, `assets/icons/` | Filled 48px icons (sprite and single files) |
| `assets/illustrations/` | Night-drive illustrations for empty and success states |

## Running Locally

Serve the project as static files. For local development, use:

```bash
npx serve . -l 4173
```

Then open:

```text
http://localhost:4173/?mode=dev
```

Dev mode starts with empty data stored in the browser's localStorage.

## Firebase Notes

Production/UAT Firebase support expects:

- Google Authentication enabled
- Firestore enabled
- UAT domain added to Firebase authorized domains
- Firestore rules scoped to authenticated users
- Hosting served over HTTPS

Push notifications require:

- Firebase Cloud Messaging enabled
- Web Push certificate / VAPID key
- `FIREBASE_MESSAGING_VAPID_KEY` configured in `index.html`
- A backend scheduler or Cloud Function for scheduled reminder push delivery

The app currently supports device registration for push notifications. In-app alerts work without backend scheduling.

## Brand Logos and Search

1. In Vercel, set `logoDevPublishableKey` (`pk_...`, public) and `logoDevSecretKey` (`sk_...`, server only), then redeploy.
2. Publish `firestore.rules`.
3. In the Firebase console create the document `us` in a new collection `brands`, with one string field `list` holding the whole text of `brands.json`. To change the list later, edit that field: phones pick it up the next day.

All three are needed per environment (Dev project for Preview, production project for Production). Each brand is `["Name", "domain.com", "fuel" | "service" | "both"]`; put popular brands first, because the order decides which match shows first.

## Receipt Scanning

1. Create a free key in Google AI Studio, in a project with no billing account (its Billing Tier must say Free). A project with billing and no credits answers 402 and never falls back to the free tier.
2. In Vercel, set `geminiApiKey` for Preview and Production, then redeploy.

In production only the primary user (`fuelTrackerPrimaryUid`) can scan; if that variable is missing, nobody can. The free tier may use photos to improve Google products, so crop out names, card numbers, plates and VINs.

## Release Checklist (3.1.0)

Deploys are Vercel builds of the repo root. Before merging `dev-3.1.0` to `main`:

1. Nothing to publish in Firebase: the rules and data are the same as 3.0.1. Download a JSON backup from the live app.
2. In Vercel, enable `geminiApiKey` for Production and check that `fuelTrackerPrimaryUid` is set there, or nobody can scan (see Receipt Scanning).
3. Open the Preview (Dev Firebase project) in a fresh browser session and sign in with Google and with email.
4. First run: welcome screen, then "Add your first car" opens the new-car sheet.
5. Scan a fuel and a service receipt: crop, Send, check the filled form, Save. Then add a car, fuel and service entries from the **+** menu, each with a gas station or service center; check MPG, Spend and Price charts on Home.
6. Messages: save an empty form (mistakes under the fields), enter an odometer lower than an earlier entry, sign out. No browser boxes anywhere. Timeline: logos, search, type chips, receipt sheet edit and delete.
7. Garage: swipe between cars, info sheet edit/delete, reminder editor and Log service, theme switch.
8. Alerts: overdue and due-soon reminders show actions; a full tank 20% below the average of the last 5 shows "MPG is down" with a working View entry button; all-clear state when nothing is due.
9. As the primary user: JSON backup and restore. As a capped user: backup hidden, 1 car and 10 entries enforced.
10. Install as a PWA; confirm the service worker cache version matches `CACHE_NAME` in `sw.js` and assets load offline.

## Data Privacy Notes

- VIN and license plate values are masked in normal card display.
- VIN can be copied from the Garage card.
- Backup files may contain sensitive vehicle details. Treat exported JSON files as private data.

## Branches

Active development branch: `dev-3.1.0` (merged to `main` after the checklist above).
