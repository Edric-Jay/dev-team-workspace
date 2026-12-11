# Handoff

| Field | Value |
|-------|-------|
| Project | inventory-management |
| From | team-lead |
| To | test-automation-engineer |
| Stage | testing |
| Timestamp | 2026-12-08T07:00:00Z |

Mode: collaborative. This handoff is task `inventory-tests` only. Do not start a later stage.

## Read

- `projects/inventory-management/.icm/tasks/plan.md` (task `inventory-tests`)
- `projects/inventory-management/docs/requirements/requirements.md`
- `projects/inventory-management/docs/architecture/architecture.md`
- `projects/inventory-management/src/frontend/app/page.tsx`
- `projects/inventory-management/src/frontend/lib/inventory.ts`
- `agency/standards/testing.md`

## Write scope

`projects/inventory-management/tests/` only.

Do not edit `src/frontend`. Do not edit anything under `src/`. Do not commit.

## Task

Playwright tests for the UI journey. A test creates its own data and waits on a condition. It does not sleep a fixed delay.

The Next app root is `projects/inventory-management/src/frontend`. Start it from the Playwright `webServer` on a port other than 3000 and 3010. Use port 3020. Do not set `reuseExistingServer` to the already-running 3010 server, because that server has leftover Bolts data.

Clear the localStorage key `inventory-management.items` before each test.

Cover these four success measures:

- Create an item and see its name and quantity.
- Reload and see the same values.
- Update the quantity and see the new quantity.
- Reload after the update and see the new quantity.

Cover these five failure cases:

- An empty name shows `Enter a name.`
- A quantity that is not a whole number zero or greater shows `Enter a whole number, zero or greater.`
- A duplicate name shows `That name is already in the list.`
- Updating after the stored item was removed shows `That item is not in the list.`
- A corrupt stored value shows `The stored list cannot be read. It was left unchanged.` and the raw localStorage string is unchanged.

Accessible names are `Name`, `Quantity`, `Add item`, `Quantity for {name}`, and `Update {name}`.

Install Playwright under `tests/` only, not in `src/frontend`.

## Acceptance

- [x] Tests live under projects/inventory-management/tests/
- [x] They cover the four success measures and the five failure cases above
- [x] No edits under src/
- [x] No git commit

## Report

- Completed work: Playwright coverage for add, reload, update, reload, and the failure alerts. Six tests passed.
- Files modified: projects/inventory-management/tests/package.json, package-lock.json, playwright.config.ts, inventory.spec.ts
- Tests executed: npx playwright test, exit 0, 6 passed. Evidence collector re-ran it, exit 0, 6 passed (15.4s).
- Issues encountered: storage-unavailable was not exercised. A dev server on port 3010 was stopped so the suite could use its own server on 3020.
- Next recommended action: application-security-engineer writes the security report and a pending security gate.
