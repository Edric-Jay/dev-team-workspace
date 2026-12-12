# Security review: bank and e-wallet statement import (PDF)

Reviewer: `application-security-engineer` subagent, working from `agency/roles/application-security-engineer.md` and `agency/standards/security.md`. Read-only review: no product code was changed.

Base: commit `effe58d`. The change is uncommitted work from handoffs `2026-12-12T091825Z-frontend-developer.md` (PDF statement import) and `2026-12-12T095417Z-frontend-developer.md` (mark a row as a transfer).

Method: read the diff with `git diff effe58d` and the untracked files. Also read, for reference: `public/sw.js`, `importRowsRemote` in `lib/supabase/repository.ts`, `importParsedRows` in `lib/domain/mutate.ts`, `csvCell`/`toCsv` in `lib/domain/csv.ts`, and `import_ledger_entries`, `save_ledger_entry` and `private.assert_transaction_shape` in `supabase/migrations/20261209120000_init.sql`. Checked the installed `node_modules/pdfjs-dist` for its version, licence and eval code paths, and ran `npm audit --omit=dev`. `src/import-samples/` was not opened.

Gate: `../approvals/security.md` is already `approved` for an earlier artifact (features 2 to 8). This review did not create or change it. **The user decides whether this change needs a new security gate.**

## Scope

- `src/lib/pdf/read-pdf.ts` (new)
- `src/lib/domain/pdf-table.ts`, `statement-formats.ts`, `statement-import.ts` (new)
- `src/lib/domain/csv.ts` (one extra header-error line)
- `src/components/dialogs.tsx` (`ImportDialog`)
- `src/package.json`, `src/package-lock.json` (`pdfjs-dist` 6.5.438)
- `src/.gitignore` (`/import-samples/`)

Not in scope: `src/components/screens.tsx` (a layout fix for mobile bill rows, with no security surface).

## Checks

| Check | Result |
|---|---|
| Statement data stays on the device | Pass. The `File` is read with `file.arrayBuffer()` and parsed by pdf.js in a same-origin worker. The changed files make no `fetch`, XHR or `navigator.sendBeacon` calls and write nothing to `console`, `localStorage`, `sessionStorage` or IndexedDB. No `cMapUrl`, `standardFontDataUrl` or `wasmUrl` is set, so pdf.js has no URL to fetch from, and text extraction does not decode images. Rows reach Supabase only after the user presses Import, through the same path as the CSV import. |
| PDF password handling | Pass, with note N1. The password is held only in `useState` and is sent to `getDocument` for one call (in the worker it is a postMessage to the same origin). It is cleared when the file opens, when a new file is picked, and when the dialog unmounts. It is never logged, stored or put in a URL. The input is `type="password"` with `autoComplete="off"`. |
| pdf.js hardening and CVE history | Pass. CVE-2024-4367 (code run through the FontMatrix in the eval-compiled glyph path, fixed in 4.2.67) does not affect 6.5.438. `isEvalSupported` no longer exists in 6.x: `grep` finds no `isEvalSupported`, `eval(` or `new Function` in `legacy/build/pdf.worker.mjs` or `pdf.mjs`. `disableFontFace: true`, `useSystemFonts: false` and `enableXfa` (off by default) are used. Only `getTextContent()` is called. No page is rendered, no annotation layer or scripting sandbox is loaded, and PDF JavaScript never runs. |
| Worker origin | Pass. `new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.mjs", import.meta.url), { type: "module" })` is bundled by Turbopack into `/_next/static/media/` (the handoff confirms this for the Android export). It is same-origin on the web and in Capacitor, and never comes from a CDN. |
| XSS from PDF text | Pass. The changed files have no `dangerouslySetInnerHTML`. Payee, date, type, error messages (which quote PDF text) and `title={row.note}` are rendered as React text or attributes, which React escapes. |
| Imported text written to the database | Pass. The client clips payee to 200 and note to 2000 characters. The database enforces the same limits with `check (char_length(payee) <= 200)` and `check (char_length(note) <= 2000)`. Amounts are checked by `parseStatementAmount` and by the `numeric(14,2)` column checks. |
| CSV formula injection on later export | Pass. `csvCell` prefixes a `'` to values starting with `= + - @ TAB CR`, and payee and note go through `csvCell`. PDF text is whitespace-trimmed before it is stored, so a leading space cannot hide a `=`. |
| No new server surface | Pass. The flow calls `workspace.importRows` → `importRowsRemote` → the existing `import_ledger_entries` RPC: `security invoker`, `auth.uid()` required, anon revoked, and every row goes through `save_ledger_entry` and RLS. The new "Other" category goes through the existing `saveCategory`. No migration, route or edge function is added. |
| Transfer rows reference only the user's own active accounts | Pass. On the client, `planStatementImport` accepts only an active account that is not the import account. Rows carry account names, which `matchName` resolves among active accounts only and requires to match exactly one (active names are unique per user, `accounts_active_name_idx`). On the server, `assert_transaction_shape` checks `account_id` and `destination_account_id` against `user_id = auth.uid()`, rejects archived accounts on insert, rejects a destination equal to the source, and rejects a category or bucket on a transfer. A tampered client cannot point a transfer at another user's account. |
| Dependency | Pass, see N3. `pdfjs-dist` is pinned exactly at `6.5.438` with a lockfile integrity hash, under the Apache-2.0 licence. `npm audit --omit=dev` reports `found 0 vulnerabilities`. The only transitive additions are the optional `@napi-rs/canvas` package and its 11 platform binaries (MIT). None has an install script. |
| Service worker | Pass. `public/sw.js` caches only same-origin GETs for `/_next/static/`, `/icons/` and page navigations. The PDF is never requested over the network, and Supabase is another origin that the worker does not touch. The cached pdf.js chunks and worker are public code with no user data. |
| Real statements kept out of git | Pass. `/import-samples/` is in `src/.gitignore`, `git ls-files import-samples` is empty, and `git check-ignore` confirms the rule. |
| Secrets in source, tests or config | Pass. No keys, tokens or passwords appear in the changed files. |

## Findings

No blockers. No should-fix findings.

| # | Severity | File | Lane | Finding |
|---|---|---|---|---|
| N1 | note | `src/components/dialogs.tsx` (`openPdf`) | frontend-developer | The password is cleared on success, on a new file and when the dialog unmounts, but not when a protected PDF opens and then fails as `no-text` or `unreadable`, or when the reader throws (`catch`). In those cases the password stays in component state until the dialog closes. The window is short and only in memory. To fix, call `setPassword("")` in the non-password error branches and in the `catch`. |
| N2 | note | `src/lib/domain/pdf-table.ts` (`rebuildTable`) | frontend-developer | Attaching lines to their nearest anchor is O(lines × rows), and the whole parse runs on the main thread. A very large or crafted PDF could freeze the tab. Only the user's own chosen file is affected, so this is self-inflicted and not exploitable across users. A page or item cap (for example, refuse more than 200 pages) would bound it. |
| N3 | note | `src/package-lock.json` | devops-engineer | `pdfjs-dist` pulls in the optional native `@napi-rs/canvas` binaries, which are used only under Node and never in the browser bundle. They are installed on developer and CI machines. Installing with `npm ci --omit=optional` would skip them, but check that the build still passes first. |
| N4 | note | `src/tests/statement-import.test.ts` | frontend-developer | The fixtures look invented ("Sample Grocer", "Sample Telco", `****1234`). One person name, "Alexandra Bettina Dela Cruz Example", has an "Example" suffix. This review did not open the real samples, so it cannot compare. The developer should confirm that no fixture string was copied from a real statement. |
| N5 | note | process (`.icm/handoffs/2026-12-12T091825Z-frontend-developer.md`) | team-lead | The handoff says the GCash PDF password was given in chat. It is not in any file in this diff, but it remains in the conversation transcript. Kinsenas cannot change this password; the user can decide whether that matters to them. |
| N6 | note | `src/components/workspace.tsx` (existing behaviour, not changed) | frontend-developer | In sample (demo) mode, imported rows are saved into the browser's `sessionStorage` like any other sample data. Real statement rows imported in demo mode would therefore stay in session storage until the tab closes. This is expected, but the user should know about it. |

## Not checked

- No browser or device run of the dialog. No dynamic test with a malformed or hostile PDF.
- The SQL was read, not executed.
- No penetration test.

## Recommendation on the gate

The existing `security.md` approval covers the features 2 to 8 migration, not this change. This change adds a third-party parser for untrusted files and a new import entry in the UI, but no new server surface: it reuses the RLS-protected `import_ledger_entries` RPC, and the database already enforces account ownership and length limits. This review found no blocker and no should-fix. The user decides whether to record a new security gate for this change. If one is wanted, it would be created as `pending` and set by the user.
