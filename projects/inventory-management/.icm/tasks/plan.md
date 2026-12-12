# Plan: Inventory Management

Gates live in `../approvals/`. The Status column below is the only home of a task's status.

## Sequence

| ID | Lane | Owner | Status | Write scope | Depends on |
|----|------|-------|--------|-------------|------------|
| scaffold | frontend | frontend-developer | done | `projects/inventory-management/src/frontend/` | none |
| inventory-module | frontend | frontend-developer | done | `projects/inventory-management/src/frontend/` | scaffold |
| inventory-screen | frontend | frontend-developer | done | `projects/inventory-management/src/frontend/` | inventory-module |
| inventory-tests | test | test-automation-engineer | done | `projects/inventory-management/tests/` | inventory-screen |

### scaffold

- Done when: A reviewer finds a Next.js app under `projects/inventory-management/src/frontend/` with TypeScript, Tailwind CSS, shadcn/ui, and Framer Motion installed, and that directory still has no inventory behavior.
- Includes: The Next.js application shell with TypeScript, Tailwind CSS, shadcn/ui, and Framer Motion installed.
- Excludes: `listItems`, `addItem`, `updateQuantity`, any inventory screen, Local Storage item data, tests, and every path outside `projects/inventory-management/src/frontend/`.

### inventory-module

- Done when: A reviewer can call `listItems`, `addItem`, and `updateQuantity` in the browser with no inventory screen. The Local Storage key `inventory-management.items` holds a JSON array of `{ name, quantity }`. Quantity is a whole number, zero or greater. An empty name after trim fails. A duplicate name fails. A stored value that is not that list fails closed. A failed write leaves the previous list unchanged.
- Includes: The `inventory` module only. `listItems` takes no inputs and returns the stored list in stored order, or an empty list when this browser has no stored list. It fails when Local Storage is unavailable and when the stored value is not a list of items with a name and a whole-number quantity. `addItem` takes a name and a quantity, appends the item, and returns that item and the full list now stored. It fails when the name is empty after trim, when the quantity is not a whole number zero or greater, when that name is already stored, and when Local Storage is unavailable. `updateQuantity` takes the item name and the new quantity, replaces that quantity in place, and returns the updated item and the full list now stored. It fails when the name is empty after trim, when the quantity is not a whole number zero or greater, when no stored item has that name, and when Local Storage is unavailable. The name identifies the item.
- Excludes: Any screen, tests, a server, an API, accounts, sync, a database, and every path outside `projects/inventory-management/src/frontend/`.

### inventory-screen

- Done when: A reviewer can record a name and quantity, see the list and the on-hand quantities, and update a quantity. The form and list use shadcn/ui, the layout uses Tailwind CSS, and animation uses Framer Motion. After a reload, the same browser shows the same values.
- Includes: One screen that calls `listItems`, `addItem`, and `updateQuantity`. It records a name and a quantity, shows the stored list and on-hand quantities, and updates a quantity. Persistence stays in the module, so a reload in the same browser shows the stored names and quantities.
- Excludes: New module operations, tests, a server, an API, accounts, sync, a database, and every path outside `projects/inventory-management/src/frontend/`.

### inventory-tests

- Done when: Automated tests under `projects/inventory-management/tests/` pass for the four success measures: creating an item shows its name and quantity; reload shows the same item and quantity; updating a quantity shows the new quantity; reload after an update still shows the new quantity. The same tests cover an empty name, a bad quantity, a duplicate name, a missing name on update, and a corrupt stored value that leaves the previous list unchanged.
- Includes: Automated checks of those four success measures and of the module failures named in the architecture.
- Excludes: Changes under `src/`, a server, an API, a database, and every path outside `projects/inventory-management/tests/`.
