# Security report

- Project: inventory-management
- Stage: security review
- Date: 2026-12-08
- Scope: client-only Next.js frontend. Item data is the localStorage key `inventory-management.items`.
- Result: No blocker.

## Findings

### 1. Same-origin readers can see the item list

- File: `src/frontend/lib/inventory.ts`
- Severity: note
- Lane: frontend

The list lives in this browser under `inventory-management.items`. Any script on this origin, and anyone using this browser profile, can read and change that key. This version has no accounts and no server. The threat model in `docs/architecture/architecture.md` already accepts that residual risk. Authentication, a server, and encryption stay out of scope for this version.

### 2. Very large quantities can round before they are stored

- File: `src/frontend/app/page.tsx`
- Severity: note
- Lane: frontend

`quantityFromField` accepts a digit string and passes it through `Number`. A whole number above `Number.MAX_SAFE_INTEGER` (9007199254740991) can become a different finite integer before `addItem` or `updateQuantity` runs. `isWholeQuantity` in `src/frontend/lib/inventory.ts` then accepts that rounded value, because it is still a finite integer greater than or equal to zero. The list never leaves this browser, so the rounding stays on this profile.

No finding has severity `should-fix`.

## Checklist

### Authentication and authorization on new entry points

The page is `src/frontend/app/page.tsx`, a client component rendered by `src/frontend/app/layout.tsx`. The app directory has those two files. There is no route handler and no server action. The page loads and edits the local list. See finding 1 for the accepted residual risk.

### Access checks that trust a client-supplied id or role

The item name is the identifier. There is no role field. `addItem` rejects a duplicate trimmed name. `updateQuantity` changes the quantity only when that trimmed name is already in the stored list. A caller on this page can only affect the list in this browser.

### Injection in SQL, shell, and templates

The frontend has no SQL, no shell calls, and no server template. Names are React text in `src/frontend/app/page.tsx` (the list, the quantity label, and the update button). Alert text comes from a fixed map keyed by an error code. The quantity input id is `quantity-for-` plus `encodeURIComponent(name)`. `src/frontend/app`, `src/frontend/lib`, and `src/frontend/components` do not use `dangerouslySetInnerHTML`, `eval`, or `document.write`.

### Secrets in source, logs, tests, and committed config

`src/frontend/lib/inventory.ts`, `src/frontend/app/page.tsx`, `src/frontend/app/layout.tsx`, `src/frontend/next.config.ts`, and `src/frontend/package.json` contain no credentials. The project has no `.env` file. Stored records are a name and a quantity.

`npm audit` printed a Node warning that `NODE_TLS_REJECT_UNAUTHORIZED=0` is set. That variable is the machine environment. Source under `src/frontend/app`, `src/frontend/lib`, `src/frontend/components`, and `tests` does not set it. The warning is not a finding.

### Server-side enforcement of limits the UI also shows

This version has no server. `src/frontend/lib/inventory.ts` enforces the same limits the form explains:

- A name that is empty after trim returns `empty-name`.
- A quantity that is not a finite integer greater than or equal to zero returns `invalid-quantity`. The page also rejects a field that is not `0` or a digit string without a leading zero, and it sends `NaN`, which the module rejects.
- A second item with the same trimmed name returns `duplicate-name`.
- An update for a missing name returns `not-found`.

### Dependencies the change adds

`npm audit` in `src/frontend`, using `package-lock.json` and including devDependencies, exited 0. The report listed 0 info, 0 low, 0 moderate, 0 high, and 0 critical across 609 dependencies. `npm audit` in `tests` exited 0 with an empty vulnerability set. No CVE number is stated here.

Locked direct runtime versions in `src/frontend/package-lock.json`: `next` 16.5.1, `react` 19.3.1, `react-dom` 19.3.1, `framer-motion` 15.0.1, `@base-ui/react` 1.9.0, `cn` 0.5.2, `shadcn` 4.24.1, `lucide-react` 1.89.0, `class-variance-authority` 0.7.1. Tests depend on `@playwright/test`.

### `lib/inventory.ts` checks

- Untrusted JSON is fail-closed. `parseStored` returns `invalid-stored-value` when parsing throws, the value is not an array, an entry is not an object with a string name and a whole-number quantity, a name is empty or not already trimmed, or a trimmed name is repeated. `listItems` only reads. The page shows the fixed message and does not write a replacement.
- A failed write does not replace the stored string. `writeItems` calls `setItem` once inside `try`. On a throw it returns `storage-unavailable` and does not write another value. `addItem` and `updateQuantity` return that error before reporting success. Playwright did not exercise `storage-unavailable`. The corrupt-value test left the raw string `not-json` in place.
- Names are trimmed. `trimmedName` trims and rejects an empty result. A stored name that still has surrounding spaces fails closed on read.
- Quantities are whole numbers greater than or equal to zero. `isWholeQuantity` requires a finite integer `>= 0`. See finding 2 for digit strings above the safe integer range.
- Duplicate names are rejected on add, and a stored list that already contains a duplicate trimmed name fails closed on read.

## Evidence

This review did not re-run Playwright. `.icm/reviews/test-report.md` records `npx playwright test` in `projects/inventory-management/tests` with exit code 0, 6 passed, 0 failed. The evidence collector re-ran it, exit code 0, 6 passed (15.4s). No failing assertion. `storage-unavailable` was not exercised.

This review ran `npm audit` in `src/frontend` and in `tests`. Both exited 0 with no reported vulnerabilities.

## Gate

No blocker. `.icm/approvals/security.md` stays `pending`. Code review has not started.

## Close

- Completed work: Reviewed the inventory-management frontend against `agency/standards/security.md` and the threat model. No blocker. Two notes, both owned by frontend: localStorage on this origin is readable by design, and quantities above the safe integer range can round in `src/frontend/app/page.tsx`.
- Files modified: `projects/inventory-management/.icm/reviews/security-report.md`, `projects/inventory-management/.icm/approvals/security.md`
- Tests executed: `npm audit` in `src/frontend` (exit 0, 0 vulnerabilities) and `npm audit` in `tests` (exit 0, 0 vulnerabilities). Playwright was cited from `.icm/reviews/test-report.md` (exit 0, 6 passed, 0 failed) and was not re-run.
- Issues encountered: `npm audit` printed `NODE_TLS_REJECT_UNAUTHORIZED=0` from the machine environment. Project source does not set that variable, so it is not a finding. `storage-unavailable` remains untested.
- Next recommended action: The user sets `.icm/approvals/security.md` to approved before code review. Code review stays unstarted.
