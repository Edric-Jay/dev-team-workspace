---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-13T17:00:00Z
base: b440d09
status: reported
---
# Handoff: frontend-developer - two APK editions, spending calendar, Overview, quicker Add form with amount math, charts, Settings groups, swipe actions, dark mode

The user reported that Android blocked the APK "to protect the device" and chose option B: a standard edition without notification capture, plus a separate capture edition. They then asked for 1 (spending calendar), 11 (transfer receipts to own accounts), 13 (Overview first screen), 14 (quicker Add form, with simple + − × ÷ math in the amount input), 19 (charts), 20 (Settings tidy-up), 16 (dark mode check) and 15 (swipe actions). This request does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/lib/`
`projects/kinsenas/src/components/`
`projects/kinsenas/src/tests/`
`projects/kinsenas/src/android/`
`projects/kinsenas/src/scripts/`
`projects/kinsenas/.icm/`

## Task

- [x] Gradle editions: standard (no notification listener) and capture.
- [x] Items 1, 11, 13, 14 (with amount math), 19, 20, 16, 15.
- [x] Tests with made-up values; browser check (mobile, dark and light); both APKs.

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: only the 7 existing errors); `npm run build:android`, `npm run apk`; then
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-13T170000Z-frontend-developer.md --base b440d09`

## Report

- Completed work:
  - Two editions (`android/app/build.gradle` product flavors). `standard` is `dist/kinsenas-debug.apk`: no notification listener in its manifest, so Play Protect's install-from-file block does not apply. `capture` is `dist/kinsenas-capture-debug.apk`: it adds the listener (manifest in `src/capture/`) and registers the plugin when `BuildConfig.CAPTURE` is set, and is installed over USB with `adb install -r`. Both use the same app id, so either replaces the other and keeps its data. In the standard edition, the Settings card explains where capture lives.
  - 14 Quicker Add form: the amount comes first in a large field with focus. Simple math works in every money field: while a field has focus, a row of + − × ÷ = keys appears; the result shows as you type; = or leaving the field puts the result in. Parsing is a small safe parser (`lib/domain/calc.ts`), never eval. Type, category and bucket are chips. Up to 6 recent payees show as chips. A new entry starts in the account used last.
  - 11: a transfer receipt whose receiver matches one of your active accounts (e.g. "GCash" → "My GCash") is filled in as a Transfer to that account, with a note to change the type if it was a payment.
  - 1 Spending calendar: a List / Calendar switch on Transactions. The month grid shades days by spending (the amount is written too) and shows month spent, per-day average and no-spend days. Tapping a day shows that day's list. Account, category and bucket filters apply.
  - 13 Overview: left to spend now shows "About ₱X a day until payday". It is followed by Bills before payday (overdue, plus due before the period ends; tap to pay or skip), then budgets, recent transactions, and the stat tiles and take-home lower down.
  - 19 Charts: "Spending per payday" line on Budgets (last 6 payday periods, dashed average, every point links to its transactions, table view). Category names in the period report link to their transactions. Category bars already linked; their fill used an undefined `var(--primary)` and now uses `var(--accent)`.
  - 20 Settings: grouped into Accounts (currency plus Manage accounts), Categories, Automation (payee rules, reminders, payment notifications) and Data (import/export, backups, duplicates), with sticky jump links.
  - 15 Swipe actions: swipe a transaction left (or use "More actions", for keyboard and screen readers) for Duplicate (copy dated today), Category (a two-tap chip dialog; split expenses open the full form) and Delete (asks for a second tap).
  - 16 Dark mode: computed contrast for the new colors. Fixed white text on the dark-mode red (2.4:1, now 8.3:1 with the background color), the "Over plan" badge (theme red on white was 2.4:1 in dark mode, now a fixed dark red) and small day numbers on dark calendar cells.
- Files modified:
  - New: `src/lib/domain/calc.ts`, `spending-calendar.ts`, `trend.ts`, `src/components/spending-calendar.tsx`, `spending-trend.tsx`, `src/android/app/src/capture/AndroidManifest.xml`.
  - Changed: `src/android/app/build.gradle`, `src/main/AndroidManifest.xml`, `MainActivity.java`, `src/scripts/build-apk.mjs`, `src/lib/domain/money.ts`, `mutate.ts` (`inputFromTransaction`), `receipt.ts` (`ownAccountFor`), `src/components/ui.tsx` (MoneyInput, ChipGroup), `dialogs.tsx`, `screens.tsx`, `workspace.tsx`, `capture.tsx`, `reports.tsx`, `report.tsx`, `src/tests/capture-and-categorize.test.ts`.
- Tests executed:
  - `npm test` pass, 203 tests (5 new groups: amount math, calendar, trend, own-account match, copy); `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-13T170000Z-*`).
  - Browser (sample mode, 375 px, dark and light):
    - Typing 120+45.5, then ×, 2, = gave 211.
    - A recent payee chip filled Groceries / Needs.
    - The calendar showed the month, and tapping Dec 13 filtered the list.
    - More actions → Duplicate added a copy; Delete → Confirm removed a row.
    - A simulated touch swipe opened the tray, and Category → Business saved.
    - The trend line drew; Settings groups and jump links worked.
    - No app console errors.
  - APKs: both verified by apksigner. The capture manifest has BIND_NOTIFICATION_LISTENER_SERVICE and the standard one does not.
- Issues encountered:
  - Swipe: after a real swipe the browser sends no click, so the "ignore the click that ends a swipe" flag swallowed the next tap. It now expires after 350 ms.
  - The trend line first did not draw (`var(--primary)` is not defined; the theme variable is `--accent`). The same bug was in the category bars and is fixed there too.
  - The sticky Settings links first hid under the phone top bar; they are now offset below it.
  - A full page load leaves the sample workspace (existing behavior); the browser test went through the app's links.
  - Real-phone swipe feel, the math keys with the phone keyboard, and both editions on a device were not tested.
- Next recommended action: install `kinsenas-debug.apk` from the file. To have capture, install `kinsenas-capture-debug.apk` with `adb install -r` instead, allow restricted settings for Kinsenas if Android asks, and then turn on access.
