---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-13T15:00:00Z
base: 1a3c3ac
status: reported
---
# Handoff: frontend-developer - widget quick add, category suggestions from history, notification capture

The user asked "9, 13 and 14" from the suggestion list: 9 quick add from the widget, 13 auto-categorize from history with a one-tap rule, 14 notification capture on Android (opt-in, on-device). This request does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/lib/`
`projects/kinsenas/src/components/`
`projects/kinsenas/src/tests/`
`projects/kinsenas/src/android/`
`projects/kinsenas/.icm/`

## Task

- [x] Widget: "+ Expense" and "Scan receipt" buttons that open the matching form.
- [x] Similar-payee category suggestions in imports and the Add form; "Always use this" makes a payee rule from an import row.
- [x] Notification capture: opt-in listener that keeps only notifications with a peso amount and no codes, on the device; review list on Transactions; settings card.
- [x] Tests with made-up values; browser check; APK.

## Check

`npm test`, `npm run build`, `npm run lint` in `projects/kinsenas/src` through `_tools/run_check.py` (lint: only the 7 existing errors); `npm run build:android`, `npm run apk`; then
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-13T150000Z-frontend-developer.md --base 1a3c3ac`

## Report

- Completed work:
  - Widget quick add: the home screen widget has "+ Expense" and "Scan receipt" buttons. Each opens Kinsenas on the matching form, once the workspace is loaded; this also works when the app was closed.
  - Category suggestions from history: when no payee rule and no earlier transaction with the exact payee applies, a payee that shares its distinctive words with an earlier one (numbers, codes and words like "pos", "purchase", "inc" ignored) gets that payee's usual category and bucket. This works in statement and screenshot imports (shown as "Ready · like “…”") and in the Add form (with a "Filled in like your earlier payee" note). Each ready import row without a rule has "Always use this for “…”", which saves a payee rule from the row's category and bucket; the row then shows "Ready · rule".
  - Notification capture (Android, opt-in): a Settings card turns it on and links to Android's notification-access screen. The listener keeps nothing unless capture is on, and then only notifications with a peso amount and no code words (OTP, PIN, verification, passcode, MPIN). Up to 100 are kept in the app's private storage on the phone. Transactions shows "From notifications": each entry is read into money in or out, amount, payee and date, and Add opens the form filled in (rules and history fill the category). After saving, the entry is removed. Dismiss and "Ignore <app>" are also there. Turning capture off deletes everything captured. Ignored apps can be captured again.
  - The general screenshot reader now accepts "P" with no space and the signs OCR reads "₱" as (£, €, ₽, ¥, $, #). A made-up screenshot showed both problems.
  - Transfer receipts (follow-up request): the receipt scanner, also used for one image shared to Kinsenas, now recognises bank and e-wallet transfer receipts (MariBank, GCash, BDO layouts). The payee is the "To" name; when the app hides that name, the receiving wallet or bank fills in instead. If the name can't be read, the payee is left empty with "Enter who you sent it to." The reference number goes in the note. Store-name lines OCR read with under 50% confidence are skipped. The share dialog's first choice now reads "A receipt or transfer receipt".
- Files modified:
  - New: `src/lib/domain/categorize.ts`, `src/lib/domain/notification-parse.ts`, `src/lib/native/capture.ts`, `src/components/capture.tsx`, `src/android/app/src/main/java/app/kinsenas/NotificationCaptureService.java`, `NotificationCapturePlugin.java`, `src/android/app/src/main/res/drawable/widget_button.xml`, `src/tests/capture-and-categorize.test.ts`.
  - Changed: `src/lib/domain/statement-import.ts`, `app-screenshot.ts`, `src/lib/native/widget.ts`, `src/components/dialogs.tsx`, `workspace.tsx`, `screens.tsx`, `native-bridge.tsx`, `KinsenasWidget.java`, `HomeWidgetPlugin.java`, `MainActivity.java`, `AndroidManifest.xml`, `res/layout/kinsenas_widget.xml`, `res/xml/kinsenas_widget_info.xml`, `res/values/strings.xml`, `src/tests/app-screenshot.test.ts`, `.icm/workflow-state.md`.
- Tests executed:
  - `npm test` pass, 195 tests (7 new); `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-13T150000Z-{test,lint,build}.md`).
  - In the browser (sample mode): typing "CORNER MARKET 0042" in Add expense filled Groceries / Needs with the "earlier payee" note. A made-up two-row app screenshot, read by the real OCR, gave "Ready · like “corner market”" on the first row. "Always use this for “corner market”" saved the rule, and the row became "Ready · rule". The Payment notifications card showed the browser message.
  - `npm run build:android` and `npm run apk`: 15.2 MB APK, verified by apksigner. Its manifest has NotificationCaptureService behind BIND_NOTIFICATION_LISTENER_SERVICE; the dex contains NotificationCapturePlugin, NotificationCaptureService and HomeWidgetPlugin.
  - Scope check: only `.claude/launch.json` (local preview config) is outside.
  - Transfer receipts: 7 screenshots the user supplied went through the real OCR in the browser and were then deleted from `public/`. Before: payee wrong on all 7. After: amount right on 6 of 7, date right on every one that shows a date, payee right or honestly empty on 6 of 7. The seventh is a ~200 px wide image OCR cannot read. Tests use made-up receipts only (198 tests pass).
- Issues encountered:
  - The made-up screenshot first gave "No transactions found". OCR read "₱" as "£", and the amount pattern needed a word break after "P". Both are fixed, with test cases. A temporary console.debug of the made-up image's OCR words was used to find this and then removed.
  - Notification capture, the widget buttons and the share flow run only inside the Android app; they were checked by build, manifest and unit tests, not on a phone. Notification wording differs between apps and over time, so the parser may miss some payees; unclear directions are flagged.
  - Notification access lets the app see every notification. Kinsenas filters in the listener and keeps only payment-like ones, but the user should know what the permission grants.
- Next recommended action: The user installs the APK, turns on Payment notifications in Settings and grants access, makes a small GCash payment, and checks the entry on Transactions. They try the widget's two buttons.
