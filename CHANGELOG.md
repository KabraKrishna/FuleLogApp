# Changelog

Version lives in three places that must match: `sw.js` `CACHE_NAME`, the footer in `index.html`, and `README.md`.
2.9.x is used for fixes on `dev-3.0.0` until enhancement work starts.

## 3.1.0
Receipt scanning, in-app messages, and an MPG drop alert. Details are in the beta entries below.
- **Before deploying to production:** enable `geminiApiKey` for Production in Vercel. There are no rules or data changes.
- New: scan a receipt to fill in the entry form (beta.1, beta.2). In production only the primary user can scan.
- New: the app's own sheets, field messages and toasts instead of browser boxes (beta.3).
- New: an alert when a full tank is 20% or more below your recent average (beta.4).
- Fixed: the entry form could look stuck on short windows (beta.2).
- This release itself only bumps the version.

## 3.1.0-beta.4 (MPG drop alert)
- Alerts now warns when the latest full tank is at least 20% below the average of the 5 full tanks before it, with a button to view that entry. It needs at least 4 earlier full tanks, and partial fills count toward the next full tank as they do everywhere else.
- It clears by itself when the next full tank is back in range or the entry is corrected. It cannot tell the cause: a tank marked Full that was not, or a wrong odometer, looks the same as a car problem.
- No data, schema or rules changes.

## 3.1.0-beta.3 (In-app messages)
- The browser's own alert, confirm and prompt boxes are gone. Questions (sign out, delete, restore, odometer check) open in the app's own sheet, centred on a computer. Escape, a tap outside, or Enter on the preselected button never deletes, restores or signs out.
- Form mistakes show under each field, on entries, cars and reminders, and clear as they are fixed. Before, they were listed in one box. The car form now has a label on every field.
- Short notices (VIN copied, backup restored) are toasts at the top that leave after 5 seconds. Errors (not saved, did not load, sign-in failed) stay until dismissed. The red banner for load errors is now a toast too.
- The 10-entry limit is shown before the form opens instead of after it is filled in.
- Delete on a Timeline entry asks the same question as Delete in the form, instead of "Tap again to delete".
- If a restore fails part way, the message says that some of the backup may already have been applied.
- No data, schema or rules changes.

## 3.1.0-beta.2 (Scan fills in the form)
- A scan now fills in the entry form: Fuel or Service, date, time, station, amounts, service type, and an "Address: ..." line in Note. Services with no field of their own go in Note as "Also done: ...". Nothing is saved until Save is tapped.
- On fuel entries the price is total / gallons, so discounts are included, and last time's price is no longer kept. Odometer and full or partial tank are still entered by hand.
- Fields that were not found, that Gemini was unsure of, or that do not add up are marked **Check**. Scanning again replaces the earlier scan's values and keeps the odometer and note the user typed.
- A station already used, or in the brand list, gets its known name and logo ("Shell Oil" becomes Shell).
- Fixed: the entry form could look stuck. The Scan button had pushed Save below the bottom edge on windows shorter than about 950 px, with no scrollbar and no wheel scrolling outside the form. Save now always stays in view, the Scan button scrolls with the form, a scrollbar shows, and the wheel works anywhere on the screen. The sheet also allows for a phone browser's toolbar.

## 3.1.0-beta.1 (Scan a receipt)
- New entries have a **Scan receipt** button. Take or choose a photo, crop it, and tap Send. The app shows the date, time, place, address, amounts, service and odometer it read. This beta only shows the values; it does not fill in the form.
- Nothing leaves the phone before Send. The cropped photo is saved as a new, smaller JPEG, which drops its GPS data. It is read by Google Gemini (free tier, which may use it to improve Google products), so the crop screen asks you to leave out personal details. The app does not store the photo.
- Values are marked "Check" when they are missing, when Gemini is unsure, or when gallons x price does not match the total.
- New Vercel function `api/scan-receipt.js` and env var `geminiApiKey`. In production only the primary user can scan; on Preview any signed-in user can. Dev mode answers with a sample and sends nothing.
- The sign-in check used by brand search moved to `api/_auth.js`, shared by both functions.
- No data, schema or rules changes.

## 3.0.1
Gas station or service center with brand logos, entry time, and five bug fixes. Details are in the beta entries below.
- **Before deploying to production:** publish the new rules (with the primary uid), create `brands/us`, and set `logoDevPublishableKey` and `logoDevSecretKey`.
- New: a searchable gas station / service center dropdown with logos, and the time of each entry (beta.1).
- Fixed: duplicate entries after an offline save (beta.2), fuel form MPG after a partial fill (beta.3), overdue reminders missing from Alerts (beta.4), same-day order on the Timeline (beta.5), notes and car names over the database limits (beta.6).
- This release itself only bumps the version.

## 3.0.1-beta.6 (Text limits)
- Notes stop at 500 characters and car names at 60, the limits the database enforces. A counter appears near the limit and says when it is reached. Before, longer text could be typed, and saving failed with "The server rejected this change".
- If older text is already over a limit, saving names the field and its length.

## 3.0.1-beta.5 (Same-day order)
- Entries on the same day with the same odometer are now ordered by time, newest first. Before, the time was ignored, so a 5 PM service could appear below a 9 AM fill-up. Entries without a saved time count as 12:00 PM, the time they show.
- Different odometers on the same day still decide the order first, because an odometer only goes up.

## 3.0.1-beta.4 (Overdue reminders in Alerts)
- Alerts now lists every overdue, due and due-soon reminder, most urgent first, and the number on the bell counts them all. Before, only the first three reminders in the list were considered, so an overdue Inspection could be missing.
- Informational alerts (scheduled reminders, open partial fill) are shown only while the list has fewer than four items.

## 3.0.1-beta.3 (Fuel form MPG)
- "Est. tank MPG" on the fuel form now counts partial fills since the last full tank, so it matches the MPG shown after saving. Before, it used only the last fill (20.0 instead of 26.7 in the test case).

## 3.0.1-beta.2 (Offline saves)
- Saving or deleting while offline now closes the form after a moment, and the change syncs when the phone is back online. Before, the form stayed open as if nothing had happened, and saving again created a duplicate.
- Save is disabled while an entry is being saved, so a double tap stores it once.
- If the server rejects a change after the form has closed, the app still shows the reason.

## 3.0.1-beta.1 (Gas station or service center, and time)
- **Before deploying, publish `firestore.rules`.** Entries have three new optional fields: `place` (up to 60 characters), `placeDomain` (web domain, used for the logo) and `time` (24-hour `HH:MM`). Until the new rules are live, Firestore rejects every new entry.
- Fuel and service entries have a searchable dropdown that shows brand logos and names. It looks in places used before, then the brand list, and calls Logo.dev search only when both miss or on "Search more brands". Any typed name can be kept.
- The brand list is one Firestore document, `brands/us`, whose string field `list` holds the text of `brands.json`. The app reads it once a day and searches it on the phone. If it is missing or invalid, the shipped `brands.json` is used.
- Logos come from Logo.dev and are kept by the service worker for 30 days, across releases. Initials show when there is no logo.
- New Vercel env vars: `logoDevPublishableKey` (public, for logos) and `logoDevSecretKey` (server only, for `api/brand-search.js`). Both are optional; without them the app shows initials and searches only the list.
- Timeline rows and the receipt show the place, date and time. Older entries show "Gas station" or "Service center" at 12:00 PM. The default is never saved.
- Timeline search finds places. CSV export has Place and Time as its last two columns, blank when unknown. JSON backup and restore keep all three fields.

## 3.0.0
The redesign is complete. The app now has a dark-first glass look with an electric blue accent, a floating bottom bar with a detached + button, and the filled icon and illustration library on every screen.
- Screens shipped one at a time as 3.0.0-beta.1 to 3.0.0-beta.8: Foundation, Login, Home, Timeline, Add entry, Garage (with Settings merged in), Nav bar and Alerts. See the beta entries below for detail.
- This release only bumps the version and finishes the housekeeping: README features and release checklist rewritten for 3.0.0, and the service worker asset list now includes the add and delete icons.
- No data, schema or rules changes in the whole 3.0.0 line.

## 3.0.0-beta.8 (Alerts)
- Alerts is now a glass bottom sheet with the car's name, a close button and two groups: **Needs attention** (overdue or due-soon services, no fuel logged for 14+ days, spending running high) and **For your info** (for example an open partial fill).
- Each alert has a library icon in a coloured tile, a plain-language line ("100 mi left, due at 48,500 mi") and a button that does something: **Log service** opens the add sheet on that service, **Add fuel** opens the fuel form, **See spending** goes to Home, **Add a car** opens the new-car sheet.
- When nothing needs attention the sheet shows the all-clear illustration. The bell badge counts only the Needs attention items, as before.
- No data, schema or rules changes.

## 3.0.0-beta.7 (Nav bar)
- New bottom bar: a floating glass pill with **Home**, **Timeline** and **Garage** (filled library icons, the active tab gets a soft highlight) and a detached **+** button. Settings is no longer a tab; it lives under Garage > Preferences.
- Tapping **+** turns it into an x, dims the screen and shows two choices, **Fuel fill-up** (nearest your thumb) and **Service**, which open the add sheet on that type. Tap outside or the x to close.
- Scrolling down a list shrinks the bar to icons only; scrolling up or reaching the top brings the labels back.
- No data, schema or rules changes.

## 3.0.0-beta.6 (Garage)
- Garage and Settings are now one screen without the app header. The top shows your avatar, name and email, with a Sign out button on the right.
- A swipeable row of car cards (name, make and year, plate, ACTIVE badge, info button) followed by an "Add a car" card (with no car it is a plain centred "Add your first car" prompt, no card; capped accounts see "N of M used"). The selected card has an inset outline so it is never clipped. Swiping to a car makes it the active car; the Home picker stays in sync.
- The info button opens a sheet for that car: year/make/model, fuel, plate, VIN with copy, start odometer, counts, notes, and Edit and Delete. The Add card opens the same sheet with the new-car form.
- One scrollable tab row below the cards: **Preferences** (install app, theme Auto/Dark/Light, push), **Data** (CSV export; JSON backup and restore for the primary user only) and **Service** (reminders as rows with a progress ring, due text and an OK / SOON / DUE / OVERDUE / OFF chip; tap a row to edit it, switch it on or off, or log the service). Swiping cards does not change the tab.
- The bottom nav still has five buttons. Garage opens Service, Settings opens Preferences. Adding the first car, "Set up" on Home and the first-run prompt open the right place. The separate Settings screen and the old vehicle list are gone.
- Car cards use the `garage-profile-card.svg` illustration (view from the driver seat) as their background, with a colour shift per car. New asset `assets/illustrations/garage-profile-card.svg` and an `info` line glyph.

## 3.0.0-beta.5 (Add entry)
- New glass sheet for adding and editing entries, with a Fuel / Service switch (hidden when editing) and a date pill.
- **Fuel** uses the pump display: odometer field with a "+N mi since last entry" chip, TOTAL / GALLONS / PRICE readout typed with the device keyboard (tapping a field selects it), Full tank / Partial buttons, and a live est. tank MPG. Type any two of total, gallons and price and the third is filled in (marked AUTO). A computed price is stored with up to 3 decimals.
- **Service** uses a scrolling row of service chips, odometer and cost fields, and a note. When an enabled reminder matches the chosen service, the sheet says it will reset it and when it is next due.
- The sheet is only as tall as its content. The title and Fuel/Service switch stay put while the form, including the save button, scrolls when it does not fit (scrollbar hidden). The save button shows the amount. The date pill opens the date picker. Validation and the odometer-order warnings are unchanged, so is the log schema (no rules change).
- Date tiles (Timeline rows and receipt sheet) are now centred both ways: the month and day are trimmed to cap height with an equal gap, so top and bottom padding match. The header bell and the Timeline search button/field use the filled library icons. Opening the Timeline search hides the header search button and shows a close (x) button at the right end of the bar; closing it also clears the search.
- Not in this release, as agreed: receipt scanning and station fields.

## 3.0.0-beta.4 (Timeline)
- Timeline rebuilt: compact rows grouped by month (month header shows miles driven and total spent). Each row shows a date tile, **Full tank** / **Partial fill** or the service name, the amount, and a badge (MPG, Partial, Start or Service). MPG badge turns amber when well below your average.
- Tap a row to open a receipt sheet: date, amount, MPG / driven / cost per mile, a "this tank vs your average" meter, price per gallon, odometer, notes, **Edit** and **Delete**. Delete asks for a second tap instead of a browser dialog.
- Header has the vehicle and entry count plus a search button. Filter chips All / Fuel / Service show counts.
- Empty and no-result states use the illustration library.
- Dropped as agreed: the date-range filter and the sort menu (always newest first). Station name, address and time come with the later enhancement.

## 3.0.0-beta.3 (Home)
- Header: gas-pump icon with **Fuel Tracker PRO** (production deploy) or **Fuel Tracker DEV** (preview, local, `?mode=dev`), alerts bell with a dot when something needs attention, and a vehicle pill with the selector.
- Home rebuilt: MPG gauge with a "above/below your average" pill, Last tank / Cost per mile / Odometer, a "Spent this month" card (fuel + service, average month, segmented bar), Trends card and a "Service coming up" list (top 3 reminders).
- First-run states: no vehicle, no entries yet, and only-one-fill-up, each with a single call to action.
- Trends chart cut to three views: MPG (last 10 tanks), Spend (last 6 months, fuel + service stacked) and Price per gallon (last 10 fills). Cost per mile and Split charts are gone.
- Uses the filled icon and illustration library: empty-garage and refueling-log art on the first-run cards, filled service icons and reminder icon in Service coming up, vehicle icon in the header pill.
- Removed from Home: Decision Cues, Notes, Monthly Summary with its month selector, Total Ownership Cost, Usage and the duplicate bars. The navigation bar is unchanged until item 7.

## 3.0.0-beta.2 (Login)
- New "night drive" welcome: animated road and gauge scene, floating stat chips, headline, then **Continue with Google** and **Continue with email** in a glass sheet. The login screen stays dark in Light theme too.
- Email opens a separate sign-in screen ("Welcome back"). A link switches the same form to **Create account** ("Start tracking"), where the password field asks for at least 6 characters. Password show/hide button and **Forgot?** link. Google sign-in is only on the welcome screen. Create account has a **Confirm password** field and refuses a mismatch before contacting Firebase. A back arrow returns to the welcome screen.
- "Check your inbox" screen for unverified email users keeps its three actions (I've verified, Resend, Sign out); sign-out returns to the welcome screen.
- Errors and confirmations show in one amber message box at the bottom of the sheet.
- Dev mode shows a ""Local data" tag and a single **Enter dev mode** button (no email form), as before.
- No logo or title on the login screens. The build script now also writes `self.APP_ENV` (`production` or `development`) into `firebase-config.js`, for the "Fuel Tracker PRO / DEV" title that the Home header will show.
- Removed the "Authorized Access Only" line, which stopped being true when sign-in opened to any Google user.
- No change to sign-in logic, error messages or verification handling. New glyphs: eye, eye off, mail, back arrow.
- Not yet redesigned: the "forgot password" flow still sends the reset link from whatever is in the email field and reports the result in the message box (the mockup has separate reset screens).

## 3.0.0-beta.1 (Foundation)
First step of the 3.0.0 redesign. Shared styles only; each screen is rebuilt in its own later beta.
- New palette: deep navy base with soft glows, electric blue accent, amber kept for warnings and violet for service. Tailwind's gray and blue scales are remapped to it, so every current screen already picks up the new colours.
- Inter for text and Space Grotesk for numbers, from Google Fonts, cached by the service worker as optional assets (system fonts if they fail).
- Glass card and sheet styles, accent fill, number and label styles, as shared classes for the screen rebuilds.
- Theme switch in Settings is now Auto / Dark / Light, default Dark. It is applied before first paint, so there is no light flash. Anyone who had picked light mode in 2.x keeps it. The browser bar colour (`theme-color`) and the manifest follow the new base colour.
- Font Awesome removed. Icons come from the project's own line glyph set, inlined as an SVG sprite. Nine glyphs were added to cover what Font Awesome provided (close, chevron, check, warning, copy, more, upload, bell off, Google mark).
- Icon library committed under `assets/`: 46 filled icons, the line sprite and 8 illustrations, with embedded provenance metadata stripped to keep files small.
- `car-profile.png` (1.6 MB, precached on every install) removed. Garage cards show the vehicle icon instead until the Garage rebuild.
- Chart grid and label colours updated for the new palette.

## 2.9.11
- No more auto-created "My Car" vehicle. A user with no vehicles is taken to the Vehicles tab with the Add Vehicle form open (once per sign-in) and creates their own profile.
- Default reminders are still seeded, in `rem0`..`rem3`, once the user's first vehicle exists.

## 2.9.10
- JSON backup and restore are now available only to the primary user (`fuelTrackerPrimaryUid`). Capped users don't see the buttons, and both functions refuse to run for them. Backup files use random ids that the per-user caps reject, so a restore would have failed partway.
- CSV export stays available to everyone.
- In dev mode (no primary user) the backup buttons are hidden too.
- Planned for enhancement: a restore template in the capped-slot format, possibly as a subscription feature.

## 2.9.9
- Removed vehicle archiving: the Archive/Restore menu items, the "Archived Vehicles" section, the archived count in the restore preview, and the `archived`/`archivedAt` fields from the vehicle sanitizer.
- Vehicles that were archived before this version now show as normal vehicles. Editing one drops the old archive fields.
- `firestore.rules` still accepts `archived`/`archivedAt`. Remove them from `validVehicle` only after installed PWAs have updated (schema-removal order in CLAUDE.md).

## 2.9.8
- Email/Password sign-in on the login screen: sign in, create account, and forgot password. Hidden in dev mode.
- New accounts get a verification email. Until verified, the user sees a "check your inbox" panel (resend, sign out, "I've verified my email") instead of an empty app, because the rules deny unverified Email/Password users.
- "I've verified my email" reloads the user and forces a fresh ID token, so the rules see `email_verified` right away without signing out.
- Readable messages for common sign-in errors (wrong password, existing account, weak password, too many attempts).

## 2.9.7
- Every save and delete now tells the user when it fails, with a plain reason (rejected by the server, offline, or the raw error). Before this, a rejected save did nothing visible.
- A failed log save keeps the entry form open with the user's input.
- Live data listeners (vehicles, logs, reminders) show a red banner when the server refuses to load data, including a hint about verifying an email address.
- Failed default-reminder seeding no longer retries on every screen refresh, and shows one alert instead of four.

## 2.9.6
- New records now use the fixed slot ids that `firestore.rules` allows for capped users: vehicle `v0`, logs `log0`..`log9`, reminders `rem0`..`rem5`, push devices `push0`..`push1`. Before this, every save was rejected by the Dev rules.
- The app shows "You have reached the limit of ..." instead of saving past a cap. Freed slots (after a delete) are reused.
- The default vehicle and its 4 default reminders use slots too (`v0`, `rem0`..`rem3`).
- Push registration reuses the device's existing slot when its token is already registered.
- New optional Vercel env var `fuelTrackerPrimaryUid` (Production only): that uid gets random ids and no caps. Must match `isPrimary()` in the production rules. Without it, everyone is capped.
- Dev mode (localhost) applies the same caps, so local testing matches the Dev project.

## 2.9.5
- Removed all `backup.json` sample-data code. Dev mode (localhost, `?mode=dev`, or a null config) now starts with empty localStorage data.
- Removed `backup.json` from the service worker precache list. Its absence made the whole SW install fail, so offline caching never worked.
- Export now downloads `fuel-tracker-backup-YYYY-MM-DD.json` instead of `backup.json`.

## Before 2.9.5 (on dev-3.0.0, not versioned)
- Firebase config moved out of source into Vercel env vars (`fuelTrackerProConfig` for Production, `fuelTrackerDevConfig` for Preview), generated at build time into `firebase-config.js`.
- Added `firestore.rules` (for the Dev Firebase project) with per-user access, per-user caps, field validation, and verified-email requirement, plus emulator tests in `tests/`.
- Added CLAUDE.md.
