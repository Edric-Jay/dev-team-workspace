# Handoff

| Field | Value |
|-------|-------|
| Project | inventory-management |
| From | team-lead |
| To | frontend-developer |
| Stage | development |
| Timestamp | 2026-12-08T06:33:00Z |

Mode: collaborative. This handoff is task `inventory-module` only. Do not start `inventory-screen` or `inventory-tests`.

Do not commit. Do not edit the home page into an inventory screen. The existing title page may stay. Do not add tests. Do not add a server, an API, or a database.

## Read

- `projects/inventory-management/.icm/tasks/plan.md` (task `inventory-module`)
- `projects/inventory-management/docs/architecture/architecture.md`
- `projects/inventory-management/PROJECT.md`

## Write scope

`projects/inventory-management/src/frontend/` only.

Do not edit the home page into an inventory screen. The existing title page may stay. Do not add tests. Do not commit. Do not edit paths outside `projects/inventory-management/src/frontend/`.

## Task

`inventory-module`. Add the inventory module in `src/frontend/lib/inventory.ts`. Types may live beside that file. No screen, no server, no API, no database.

Module contract:

- Storage key exactly `inventory-management.items`.
- Item is `{ name: string; quantity: number }` after a successful write. Stored name is trimmed.
- Export `listItems`, `addItem`, and `updateQuantity`.
- Return a result, do not throw for the expected failures:
  - `{ ok: true, items: Item[] }` from `listItems` when the list is valid or absent.
  - `{ ok: true, item: Item, items: Item[] }` from `addItem` and `updateQuantity`.
  - `{ ok: false, error: "empty-name" | "invalid-quantity" | "duplicate-name" | "not-found" | "storage-unavailable" | "invalid-stored-value" }` on failure.
- `listItems` with no stored key returns ok and an empty list.
- `listItems` fails with `invalid-stored-value` when the stored JSON is not an array of `{ name: string, quantity: whole number >= 0 }`, and it must not write.
- `listItems` fails with `storage-unavailable` when `localStorage` throws on read.
- `addItem` trims the name, rejects `empty-name`, rejects a quantity that is not a whole number zero or greater (`invalid-quantity`), rejects a trimmed name that already exists (`duplicate-name`), appends, and returns the new item plus the full list.
- `updateQuantity` finds by trimmed name, replaces that quantity in place, preserves order, rejects `empty-name`, `invalid-quantity`, and `not-found`.
- Any failed add or update leaves the previously stored string unchanged.
- Names are compared after trim. Two items cannot share a trimmed name.
- `addItem` and `updateQuantity` return `storage-unavailable` when `localStorage` throws, and they leave the previously stored string unchanged.
- `addItem` and `updateQuantity` return `invalid-stored-value` when the stored JSON is not an array of `{ name: string, quantity: whole number >= 0 }`, and they must not write.
- No screen, no server, no API, no database.

## Acceptance

- [x] The three operations match the architecture
- [x] Failures use the result errors above and do not overwrite storage
- [x] The home page still has no item form or item list
- [x] No files outside src/frontend/
- [x] No git commit

## Report

- Completed work: Added listItems, addItem, and updateQuantity. Stored names must be trimmed and unique or the read fails closed. Expected failures return a result and leave the previous stored string in place.
- Files modified: projects/inventory-management/src/frontend/lib/inventory.ts
- Tests executed: npx tsc --noEmit passed. No test suite.
- Issues encountered: None.
- Next recommended action: frontend-developer builds the inventory screen.
