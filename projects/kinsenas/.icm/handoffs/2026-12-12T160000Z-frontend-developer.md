---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T16:00:00Z
base: 4330c54
status: reported
---
# Handoff: frontend-developer - scan receipts into an expense, confirmed before saving

The user asked: "yes build the receipt scanner, make it prompt for changes before adding it, like there will be confirmation first, they can assign what category etc etc". This request does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Privacy

Receipt photos hold personal data. They are read on the device with the OCR files already bundled (`/ocr/`), never uploaded, and not stored. Tests and browser checks use made-up receipts only.

## Inputs

- Working (this run): `src/components/dialogs.tsx` (TransactionDialog), `src/components/shell.tsx` (quick actions), `src/components/workspace.tsx` (DialogRequest), `src/lib/ocr/read-screenshot.ts`, `src/lib/domain/search.ts` (payee suggestions)
- Reference (every run): `agency/roles/frontend-developer.md`, `agency/standards/development.md`

## Write scope

`projects/kinsenas/src/lib/`
`projects/kinsenas/src/components/`
`projects/kinsenas/src/tests/`
`projects/kinsenas/src/android/app/src/main/AndroidManifest.xml`
`projects/kinsenas/.icm/`

## Task

- [x] Parse receipt text (pure, tested): total (TOTAL / AMOUNT DUE, never SUBTOTAL, VAT, CASH, CHANGE, DISCOUNT), date, store name, with how sure each one is.
- [x] Read a photo on the device: scale, greyscale and contrast before OCR.
- [x] "Scan receipt" in the quick actions and in the Add expense form: take a photo or upload one.
- [x] Fill amount, date and payee (the payee fills the usual category and bucket); flag unsure fields; show the photo.
- [x] A confirmation step before saving: a summary of amount, date, payee, account, category and bucket, with "Back to edit" and "Confirm and add".
- [x] Android: let the app find the camera app (no camera permission needed).

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: only the 7 existing errors); then `npm run build:android` and `npm run apk`. Before the report, run
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T160000Z-frontend-developer.md --base 4330c54`

## Report

- Completed work: "Scan receipt" in the Add menu (and a "Scan a receipt" button in Add expense) offers "Take photo" (camera) and "Upload photo". The photo is read on the device with the bundled OCR files, after being sized, turned grey and contrast-stretched; it is not uploaded or kept. The reader picks the total (GRAND TOTAL, AMOUNT DUE, TOTAL SALES, TOTAL; never SUBTOTAL, VAT, VATable, CASH, CHANGE or DISCOUNT; checked against cash minus change), the date (month-first numeric, ISO and month-name forms, with dates after today or over a year old flagged) and the store name (top lines, skipping "Operated by", address, TIN and receipt headings). A store matching a previous payee uses that payee, so its usual category and bucket fill in. Unsure or missing fields get an amber note under the field. A receipt expense then goes through "Review before adding": a summary of amount, date, payee, account, category and bucket (or split lines), note and pin, with "Back to edit" and "Confirm and add". Category, bucket and account must be chosen before review. The Android app can find the camera app through a `<queries>` entry; no camera permission is needed. The OCR worker setup moved to `lib/ocr/worker.ts`, shared with the screenshot import.
- Files modified: `src/lib/domain/receipt.ts` (new), `src/lib/ocr/read-receipt.ts` (new), `src/lib/ocr/worker.ts` (new), `src/tests/receipt.test.ts` (new), `src/lib/ocr/read-screenshot.ts`, `src/lib/ocr/tiles.ts`, `src/components/dialogs.tsx`, `src/components/shell.tsx`, `src/components/workspace.tsx`, `src/components/ui.tsx` (exports `buttonVariants`), `src/tests/statement-screenshot.test.ts`, `src/android/app/src/main/AndroidManifest.xml`, `.icm/workflow-state.md`.
- Tests executed: `npm test` pass, 155 tests (10 new); `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-12T160000Z-{test,lint,build}.md`). In the browser, a made-up receipt photo (dim, tilted, on a dark table) read total ₱347.50 (confirmed by cash minus change), date 2026-12-10 and store "Corner Market". That matched the sample payee, so Groceries / Needs filled in. Review showed the summary; Back to edit kept every field; changing to Shopping / Wants and confirming saved exactly that expense in the sample workspace. Plain Add expense still saves directly. `npm run build:android` and `npm run apk` built a 15.0 MB APK that apksigner verifies; its manifest has the IMAGE_CAPTURE query and no CAMERA permission. Scope check: only `.claude/launch.json` (local preview config) is outside.
- Issues encountered: With Tesseract's automatic and single-column layouts, the right-aligned amount column was dropped as a separate region, so no total was found. Uniform-block layout keeps each item and its amount on one line and fixed it. A temporary debug log (made-up receipt only) was used to find this and has been removed. Not yet checked: real receipt photos, and "Take photo" on an Android phone.
- Next recommended action: The user scans a few real receipts (web app and APK) and reports any total, date or store the reader gets wrong. Then commit, when the user asks.
