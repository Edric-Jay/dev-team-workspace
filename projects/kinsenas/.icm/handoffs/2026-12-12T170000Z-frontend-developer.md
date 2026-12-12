---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T17:00:00Z
base: 1efb1ab
status: reported
---
# Handoff: frontend-developer - bill reminders, share to Kinsenas, payee rules

The user asked "Build 1-3" of the suggested features: (1) bill reminders on the phone, (2) share to Kinsenas from other apps, (3) payee rules. This request does not authorize committing, pushing, merging, deploying, applying database migrations or changing any gate.

Notes for the user:
- Payee rules add a table: migration `src/supabase/migrations/20261214120000_payee_rules.sql`. It is written, not applied. Until it is applied, signed-in users see rules as unavailable; nothing else breaks. Sample mode works without it.
- This adds the `@capacitor/local-notifications` 9.0.0 plugin (MIT) and a small share plugin written in this project (no third-party share library).

Run by the team-lead acting as frontend-developer in the main session.

## Inputs

- Working (this run): `src/lib/domain/bills.ts`, `types.ts`, `mutate.ts`, `backup.ts`, `statement-import.ts`, `src/lib/supabase/repository.ts`, `src/components/workspace.tsx`, `dialogs.tsx`, `shell.tsx`, `screens.tsx` (settings), `src/android/`
- Reference (every run): `agency/roles/frontend-developer.md`, `agency/standards/development.md`

## Write scope

`projects/kinsenas/src/lib/`
`projects/kinsenas/src/components/`
`projects/kinsenas/src/app/`
`projects/kinsenas/src/tests/`
`projects/kinsenas/src/supabase/migrations/`
`projects/kinsenas/src/android/`
`projects/kinsenas/src/package.json`
`projects/kinsenas/src/package-lock.json`
`projects/kinsenas/.icm/`

## Task

- [x] Payee rules: "payee contains X → category, bucket" per income/expense; longest match wins; stored in Supabase (RLS) and in sample mode; in backups; managed in Settings.
- [x] Rules apply to statement and screenshot imports, receipt scans and the Add form, but never over a choice the user made by hand.
- [x] Bill reminders (Android app): a notification N days before each unpaid bill due date and on paydays, at a chosen time; settings on the device; rescheduled when data changes; tapping opens the Planner.
- [x] Share to Kinsenas (Android app): accept shared images, PDFs and CSVs; PDFs and CSVs open Import; images ask "Receipt" or "Bank screenshots".

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: only the 7 existing errors); then `npm run build:android` and `npm run apk`. Before the report, run
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T170000Z-frontend-developer.md --base 1efb1ab`

## Report

- Completed work:
  - Payee rules. A Settings card adds, edits and deletes rules of the form "when the payee contains X, use this category and/or bucket", for income or expense. Matching ignores case, accents and punctuation, and the longest match wins. Rules come before earlier-payee suggestions and defaults in statement and screenshot imports (rows show "Ready · rule “X”"), receipt scans and the Add form (with a "Filled in by the payee rule" note). They never replace a choice made by hand.
  - Rule storage. Rules are stored in a new `payee_rules` table with RLS and an ownership trigger (migration `20261214120000_payee_rules.sql`, written, not applied), and in sample mode, which seeds two example rules. They are included in backups and restored with fresh ids; older backups without rules still read. Until the migration is applied, signed-in users see "Payee rules need a database update"; the rest of the app is unaffected.
  - Bill reminders (Android app). A notification the chosen number of days before each unpaid due date (same day, 1, 2, 3 days or 1 week), and on paydays, at a chosen time. Paid, skipped and paid-off dates are left out, and partly paid ones say what is left. Up to 60 are planned 45 days ahead and re-planned whenever the data or settings change. Tapping one opens the Planner (bills) or Budgets (payday). Settings stay on the phone, and Android's permission is asked when you turn them on. In a browser the card says reminders come from the app and previews the next three.
  - Share to Kinsenas (Android app). Kinsenas appears in the share sheet for images, PDFs and CSVs, through a small plugin written in this project (`ShareInboxPlugin.java`). It copies the shared file into the app's cache, the web app reads it, and the copy is deleted. A PDF or CSV opens Import. Images open "What did you share?": one receipt goes to Scan receipt, and screenshots go to the MariBank screenshot import. A share received while signed out waits until the workspace is open.
- Files modified:
  - New: `src/lib/domain/payee-rules.ts`, `src/lib/domain/reminders.ts`, `src/lib/native/reminders.ts`, `src/lib/native/share.ts`, `src/components/payee-rules-card.tsx`, `src/components/reminders-card.tsx`, `src/components/native-bridge.tsx`, `src/android/app/src/main/java/app/kinsenas/ShareInboxPlugin.java`, `src/supabase/migrations/20261214120000_payee_rules.sql`, `src/tests/payee-rules.test.ts`, `src/tests/reminders.test.ts`.
  - Changed: `src/lib/domain/types.ts`, `bills.ts`, `backup.ts`, `sample.ts`, `statement-import.ts`, `src/lib/supabase/repository.ts`, `src/components/dialogs.tsx`, `screens.tsx`, `shell.tsx`, `workspace.tsx`, `src/android/app/src/main/AndroidManifest.xml`, `MainActivity.java`, `res/values/strings.xml`, `src/android/app/capacitor.build.gradle` and `src/android/capacitor.settings.gradle` (written by `cap sync`), `src/package.json`, `src/package-lock.json` (`@capacitor/local-notifications` 9.0.0, exact), `.icm/workflow-state.md`.
- Tests executed:
  - `npm test` pass, 170 tests (15 new); `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-12T170000Z-{test,lint,build}.md`).
  - In the browser (sample mode): adding, editing and refusing a duplicate rule worked. In Add expense, "GRAB*RIDE 0042" filled Transport / Needs with the note, and a hand-picked category stayed when another rule matched. The Reminders card showed the browser message and a preview of the next three reminders.
  - `npm run build:android` and `npm run apk` built a 15.2 MB APK that apksigner verifies. Its manifest has the SEND and SEND_MULTIPLE filters (image/*, PDF, CSV), the notification receivers and permissions (POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, RECEIVE_BOOT_COMPLETED, WAKE_LOCK); the dex contains ShareInboxPlugin.
  - Scope check: only `.claude/launch.json` (local preview config) is outside.
- Issues encountered:
  - Sharing and notifications only run inside the Android app, so they were checked by build, manifest and unit tests, not on a phone.
  - The migration was not applied; that is a change to the live database and needs the user.
  - Notifications use the app icon as their small icon, which some Android versions draw as a plain shape.
- Next recommended action: The user applies the migration in Supabase (SQL editor or `supabase db push`) after a backup, installs the APK, turns on reminders, and tries sharing a receipt photo and a statement PDF to Kinsenas. Then commit, when the user asks.
