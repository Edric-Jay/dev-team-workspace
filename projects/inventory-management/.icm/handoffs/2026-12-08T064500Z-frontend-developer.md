# Handoff

| Field | Value |
|-------|-------|
| Project | inventory-management |
| From | team-lead |
| To | frontend-developer |
| Stage | development |
| Timestamp | 2026-12-08T06:45:00Z |

Mode: collaborative. This handoff is task `inventory-screen` only. Do not start `inventory-tests`.

Do not commit. Do not add tests. Do not change the result shapes in `lib/inventory.ts`. Do not add delete, search, filter, sort, extra fields, a server, or an API.

## Read

- `projects/inventory-management/.icm/tasks/plan.md` (task `inventory-screen`)
- `projects/inventory-management/docs/architecture/architecture.md`
- `projects/inventory-management/src/frontend/lib/inventory.ts`
- `projects/inventory-management/PROJECT.md`

## Write scope

`projects/inventory-management/src/frontend/` only.

Do not change the result shapes in `lib/inventory.ts`. Do not add tests. Do not commit. Do not edit paths outside `projects/inventory-management/src/frontend/`.

## Task

`inventory-screen`. Replace the title-only home page at `src/frontend/app/page.tsx` with one screen. `components/ui/button.tsx` and `components/ui/card.tsx` are already present. `components/ui/input.tsx` is not. Add the shadcn input component.

The module at `src/frontend/lib/inventory.ts` already exports `listItems`, `addItem`, `updateQuantity`, `Item`, and `InventoryError`. Results are `{ ok: true, ... }` or `{ ok: false, error }`. The storage key is `inventory-management.items`. Leave those result shapes unchanged. The screen calls the module. It does not write a new list itself.

Screen contract:

- Replace the title-only home page with one screen that calls `listItems` on load, `addItem` from the form, and `updateQuantity` from each row.
- Keep the heading Inventory Management.
- shadcn/ui for the form, buttons, and list. Tailwind for layout. Framer Motion to animate items entering the list. Add the shadcn input component if it is not already there.
- Accessible names, exact:
  - textbox Name
  - textbox Quantity (the add form)
  - button Add item
  - after a successful add, the item name is visible and its quantity is visible
  - each row has textbox "Quantity for {name}" and button "Update {name}"
- Empty list shows the text No items yet.
- Show failures in an element with role alert, using these sentences only:
  - empty-name: Enter a name.
  - invalid-quantity: Enter a whole number, zero or greater.
  - duplicate-name: That name is already in the list.
  - not-found: That item is not in the list.
  - storage-unavailable: This browser cannot store the list.
  - invalid-stored-value: The stored list cannot be read. It was left unchanged.
- A failed add or update does not clear the stored list. Do not write a new list from the screen; only the module writes.
- Do not add delete, search, filter, sort, extra fields, a server, or an API.

## Acceptance

- [x] The screen records a name and quantity, shows the list, and updates a quantity
- [x] Reload in the same browser shows the stored values
- [x] Controls use the accessible names above
- [x] shadcn, Tailwind, and Framer Motion are used
- [x] lib/inventory.ts result shapes are unchanged
- [x] No tests and no git commit

## Report

- Completed work: The inventory screen is in place. At http://localhost:3010 the empty state says No items yet. Adding Bolts with quantity 12 shows Bolts and 12. Updating that row to 20 shows 20. Reloading the page still shows Bolts and 20. Adding with an empty name shows alert Enter a name. and leaves Bolts at 20. Adding Bolts again shows alert That name is already in the list. Controls are textbox Name, textbox Quantity, button Add item, textbox Quantity for {name}, and button Update {name}. The page uses shadcn Button, Card, and Input, Tailwind layout, and Framer Motion. Result shapes in lib/inventory.ts are unchanged.
- Files modified: projects/inventory-management/src/frontend/app/page.tsx. The module remains projects/inventory-management/src/frontend/lib/inventory.ts.
- Tests executed: Browser verification at http://localhost:3010 for the cases above. npx tsc --noEmit passed. No test suite.
- Issues encountered: None.
- Next recommended action: test-automation-engineer writes Playwright tests for inventory-tests.
