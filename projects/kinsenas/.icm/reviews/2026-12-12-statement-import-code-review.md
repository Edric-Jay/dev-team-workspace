# Code review: statement import (MariBank, BDO, GCash PDFs) and transfer rows, 2026-12-12

Reviewer: `code-reviewer`. Scope: the uncommitted diff against `effe58d`, described by handoffs `2026-12-12T091825Z-frontend-developer.md` and `2026-12-12T095417Z-frontend-developer.md`. Paths are relative to `projects/kinsenas/src/`. `import-samples/` was not opened.

Method: read the diff and the new files; traced `ImportDialog` into `components/workspace.tsx` (`commit`, `saveCategory`, `importRows`) and `lib/domain/mutate.ts` (`importParsedRows`, `matchId`). Ran one throwaway Vitest probe (`tests/zz-review-tmp.test.ts`, deleted right after; no file left in `src/`). No product code was changed.

## Summary

The core design is good: the table rebuild is a pure function with hand-made test items, pdf.js is pinned and loaded only when a PDF is picked, the duplicate rule (counted once per existing transaction) handles both "same statement twice" and "two equal charges on one day", and the transfer direction is right. The "Other" creation followed by the import works in the normal path because `commit` reads `dataRef.current` (`components/workspace.tsx:251`, `:466`), so the second save sees the new category.

There is one confirmed wrong-date bug in a case the code claims to support, one parsing assumption that turns into silent wrong dates if it does not hold, and some state and loader issues in the dialog.

## Blockers

### B1. A bare month in a statement period that crosses a year gets the wrong date
`lib/domain/statement-formats.ts:133-138` (`mariDate`)

The loop tries `period.endYear` first. For a bare month (the monthly interest line), it computes the month's last day in that year and then clamps it to `period.end` before checking the range. So the wrong year passes.

Scenario (probe confirmed): period `15 DEC 2026 to 14 JAN 2027`, interest line `DEC`. The code tries 2027-12-31, clamps it to 2027-01-14, which is inside the period, and returns `2027-01-14`. The correct date is `2026-12-31`. December interest is silently filed in January, in the wrong payday period. The existing test `puts a December to January statement's dates in the right year` (`tests/statement-import.test.ts:93`) covers only day-month dates.

Fix: clamp only when the unclamped date is in the same month as `period.end`, or try the years in order and accept the first one whose unclamped month-end lies inside or straddles the period. Add a test for `DEC` and `JAN` bare months in that period.

## Should fix

### S1. A date split into two pdf.js text items produces a wrong date and payee with no error
`lib/domain/pdf-table.ts:122-124` (`splitLine`)

The anchor check runs on each item separately. Only an item that matches `anchorPattern` by itself can land in the date column. If pdf.js emits MariBank's `02 MAR` as two items, `02` and `MAR`, then `02` is pushed into the description column and `MAR` matches the bare-month form.

Scenario (probe confirmed): period March 2026, row date items `02` and `MAR`, payee `Shop`. Result: `date: 2026-03-31` and `payee: "Shop 02"`, with no row error. The same applies to GCash if `2026-11-15` and `06:31 PM` arrive as two items: then no rows are found at all. The handoff checked totals against the real samples, but totals do not catch wrong dates.

Fix: assign items to columns by geometry first, then test the joined date-column text against the pattern, or merge adjacent items in the date column before the anchor test. At minimum, confirm against each sample that dates come out right (compare the first and last dates, not only totals), and add a test with a split date.

### S2. A wrapped line above its date, beyond `attachDistance`, is attached to the previous row
`lib/domain/pdf-table.ts:205`, `lib/domain/statement-formats.ts:276` (GCash `attachDistance: 6`)

A line that is farther than `attachDistance` from every anchor falls back to `previous`, the row above. That is right for text that wraps below the date, but wrong for text that wraps above it. GCash's own comment says descriptions wrap above and below, and its distance is only 6pt.

Scenario (probe confirmed): GCash row 2 has `Long merchant name` 8pt above its date line and `part two` on the date line. Row 1's note gets `Long merchant name`, and row 2's payee becomes `part two`. A wrong payee also breaks the earlier-payee category suggestion and the duplicate key on the next import. The same fallback affects BDO: a continuation line at the top of page 2 within 20pt of that page's first date joins that row, not the row on page 1. The test has a 25.6pt gap (`tests/statement-import.test.ts:131`), so the margin is small.

Fix: when the nearest anchor is beyond the distance, pick the nearest anchor on the same page in the layout's wrap direction, for example with a per-layout `wrap: "above" | "below" | "both"`. Add tests at the boundary distances.

### S3. A failed pdf.js load is cached, so "try again" can never work
`lib/pdf/read-pdf.ts:17-28`, message at `components/dialogs.tsx:594-596`

`loading ??= import(...)` keeps a rejected promise. Scenario: the installed PWA is offline the first time a PDF is picked, so the pdf.js chunk was never cached by `public/sw.js`. The import fails and the dialog says "Check your connection once and try again". Every later pick fails with the same message until the app is reloaded. A `new Worker(...)` that throws inside the `.then` is cached the same way.

Fix: on rejection, reset `loading = null`, for example with `.catch((e) => { loading = null; throw e; })`.

### S4. A slow PDF read can overwrite a newer file choice
`components/dialogs.tsx:574-593`, `:642-660`

`openPdf` is not cancelled or versioned. Scenario: the user picks a large PDF A, then picks PDF B (or a CSV) before A finishes. B is set first; when A resolves, `setPdf({ step: "ready", ... })` replaces it. The dialog then shows A's rows, with the import account chosen for B, and for a CSV it also hides the CSV "Confirm import" button (`:836`). Importing writes A's rows into the account meant for B.

Fix: keep a request counter in a ref (or the `File` that is current), and ignore results whose token is stale. Do the same in the CSV `file.text()` path.

### S5. After a failed import, the "Other" choice gets stuck
`components/dialogs.tsx:599-613`, `lib/domain/statement-import.ts:81` and `:153`, `components/dialogs.tsx:554-558`

The two writes are not atomic. The normal path works (see the summary). On failure it does not recover. Scenario: the user picks "Other (new)" as the expense fallback. `saveCategory("Other")` succeeds, then `importRows` fails (network error, or a row rejected by `saveTransaction`). The dialog stays open. `withOther` now finds the real "Other", so the `new:Other` option disappears and the selects holding `new:Other` render as "Choose…". But `categoryName` still maps `new:Other` to "Other" and the row shows Ready. Pressing Import again sets `createOther.expense = true`, `saveCategory("Other")` fails on the active-name rule (`lib/domain/mutate.ts:110`, unique index `categories_active_name_idx`), and the import cannot proceed until the user re-picks every affected select.

Fix: in `planStatementImport`, set `createOther` only when no active category of that kind is named "Other". Otherwise resolve `new:Other` to the existing one. Alternatively, have `confirmStatement` skip the create when the category already exists. Add a test where "Other" already exists and the choice is `NEW_OTHER_CATEGORY`.

### S6. The import plan is recomputed on every render, at a cost that grows with rows times transactions
`components/dialogs.tsx:563-572`, `lib/domain/statement-import.ts:136`

`planStatementImport` runs on every render, and for each statement row `payeeSuggestions` scans every transaction with `normalizeText` (NFD). Scenario: 65 BDO rows and 5,000 transactions is about 325k normalizations each time any select changes, which is noticeable on a phone. The top-50 cut can also drop an exact payee match when more than 50 payees start with the same text and the exact one has fewer uses.

Fix: build a `Map<normalizedPayee, {categoryId, bucketId}>` once per type (`useMemo` on `data.transactions`) and look it up directly. Memoize the plan on its inputs.

## Suggestions and nits

- N1. `lib/pdf/read-pdf.ts:41-52`: `task.destroy()` runs only after a successful open. The password and unreadable paths leave the loading task alive in the long-lived worker. Destroy it in every path.
- N2. `lib/pdf/read-pdf.ts:22-24`: if the worker file fails to load, `getDocument` may never settle, and the dialog shows "Reading the PDF…" forever. Consider a timeout. Also, `type: "module"` workers need Chrome 80 or later, which weakens the "older Android WebViews" comment. That is acceptable with an updated System WebView.
- N3. `lib/domain/statement-formats.ts:53-64`: `parseStatementAmount` accepts `--500` and `PHP--500` as one negative amount. It should reject a second sign.
- N4. `components/dialogs.tsx:587`: the password is cleared on success and on a new file, but not when the open ends in the `error` step (for example "no text"). It stays in component state until the dialog closes. It is memory only, but clear it in every terminal step.
- N5. `components/dialogs.tsx:717`, `:685`: with no active account, every row counts as "need a category", which is misleading next to the "Add an account first" alert.
- N6. `components/dialogs.tsx:688` with `rowChoices`: changing the import account keeps row choices. That is intended and documented, but a transfer row whose other account becomes the import account flips to "Needs an account" with no hint why. Consider clearing `otherAccountId` for those rows when the account changes.
- N7. `components/dialogs.tsx:752`, `:781` and the other row selects: `text-xs` (12px) on `<select>` makes iOS Safari zoom on focus. Android and desktop are fine.
- N8. Duplicate limitation: `lib/domain/statement-import.ts:65-90` matches on date, amount and payee. A transfer imported as "transfer out" from the MariBank statement and later seen as money in on the GCash statement has a different payee there, so it imports again as income. Mention this in the dialog help text or match transfers on date and amount across both accounts.
- N9. Security gate: the change parses untrusted files and handles a PDF password. `.icm/approvals/security.md` is `approved` only for the features 2 to 8 migration review, not for this change. Handoff 095417Z names `application-security-engineer` for this change, so the merge decision should wait for that review.

## Checked and fine

- Transfer direction: `lib/domain/statement-import.ts:126-127`. Money out gives account = import and destination = other; money in is the reverse. Category and bucket are null, an archived or same account gives `needs-account`, and duplicates are matched before any row choice (`:99-107`).
- Precedence: a row choice beats the earlier payee, which beats the fallback (`:140-143`). `suggested` is only set when the final pair equals the match (`:144`).
- Duplicate counting includes transfers into the account (`:86`). `clip` keeps payee and note within the DB limits (`supabase/migrations/20261209120000_init.sql:96-97`).
- Stale choices on a file change: reset at `components/dialogs.tsx:648-652`.
- MariBank day-month dates across a year, the BDO signed amounts and the GCash balance lines follow the tests.
- Mobile "All bills" rows (`components/screens.tsx:839-866`): the amount moved onto the title line with `shrink-0`, and the long "Remaining…" line lost `.amount`'s `nowrap`, so it wraps and no longer overlaps the progress bar. `IconCircle` accepts `className`.
- Preview table: `min-w-[30rem]` inside `overflow-auto` scrolls sideways on a 375px screen instead of squashing the selects. That is acceptable.
- `csv.ts:3` now imports `statement-formats` (pure, small) only for the message. The CSV path is otherwise unchanged.
- `pdfjs-dist` is pinned to 6.5.438 with a lockfile integrity hash. The lock also adds the optional `@napi-rs/canvas` binaries, which are used only in Node and never in the browser bundle.

## Verdict

**Changes requested.** Fix B1 and S1 to S5 before merge. S6 and the nits can follow. After the fixes: rerun `npm test`; check each real sample's first and last dates (not only totals) in the browser and in the Android app; and get the `application-security-engineer` review (N9). The merge gate `.icm/approvals/merge.md` is created as `pending`.
