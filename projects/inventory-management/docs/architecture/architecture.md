# Architecture: Inventory Management

## Context

The accepted requirements are in [requirements.md](../requirements/requirements.md).

A person keeping stock records an item name and a quantity, sees the list of items and on-hand quantities, and updates a quantity on one browser. After a reload, that same browser shows the stored names and quantities. The data stays in that browser's Local Storage. The open questions in the requirements stay product questions.

## Boundaries

- The frontend inventory module owns the screens, the checks on name and quantity, the item list, and the Local Storage key for that list.
- The backend lane stays idle. This design has no backend module.
- The database lane stays idle. This design has no database module.

## Stack

- Next.js is responsible for the browser UI that records an item, shows the list, and updates a quantity.
- TypeScript is responsible for the types of an item (a name and a quantity) and of the module operations.
- Tailwind CSS is responsible for layout and visual styling.
- Browser Local Storage is responsible for persisting the item list in this browser so a reload shows the same values.
- Framer Motion is responsible for interface animation.
- shadcn/ui is responsible for the form and list components.

## Interfaces

The frontend module is `inventory`. The UI calls these operations in the browser. They are in-browser module operations.

- `listItems` takes no inputs. It returns the stored list in stored order. Each item has a name and a quantity. When this browser has no stored list, it returns an empty list. It fails when Local Storage is unavailable. It fails when the stored value is not a list of items with a name and a whole-number quantity.
- `addItem` takes a name and a quantity. The quantity is a whole number, zero or greater. It appends the item and returns that item and the full list now stored. It fails when the name is empty, when the quantity is not a whole number zero or greater, when an item with that name is already stored, and when Local Storage is unavailable.
- `updateQuantity` takes the item name and the new quantity. The quantity is a whole number, zero or greater. It replaces that item's quantity in place and returns the updated item and the full list now stored. It fails when the name is empty, when the quantity is not a whole number zero or greater, when no stored item has that name, and when Local Storage is unavailable.

An empty name has no characters left after trimming spaces. The name identifies the item. A failed write leaves the previously stored list unchanged.

## Threat model

- Trust boundaries: Item data stays in this browser. The boundary is this origin's page and the Local Storage key `inventory-management.items`. The person keeping stock, anyone else using this browser profile, and any script on this origin can read and change that key. There is no server, account, or network API for item data.
- Assets: The asset is the JSON array under `inventory-management.items`. Each item is a name and a whole-number quantity, zero or greater. The app stores no accounts, credentials, or other secrets.
- Abuse cases: A person at the same browser can read or change the list. A script on this origin can read or overwrite the key. A call can send an empty name, a quantity that is not a whole number zero or greater, or a name that is already stored. The stored value can be changed outside the module so it is not a list of name-and-quantity items. A failed write can drop the previous list if that list is not kept.
- Mitigations: Trim a name and reject it when it is empty. Reject a quantity that is not a whole number zero or greater. Reject a duplicate name. Leave the previous list in place when a write fails. Treat the stored JSON as untrusted when reading it back. Fail closed when the stored value is not a list of name-and-quantity items. Do not put secrets in the app, because there are none. Local Storage stays readable by any script on this origin and by anyone using the browser profile. A server, authentication, encryption at rest, and a database are out of scope for v1.

## Decisions

- [v1 item shape](../../.icm/decisions/2026-12-08-v1-item-shape.md). v1 stores only a name and a quantity, and the other open questions remain product questions.
- [Client-only Next.js](../../.icm/decisions/2026-12-08-client-only-nextjs.md). The app has no server runtime for item data.
- [Single Local Storage key](../../.icm/decisions/2026-12-08-single-local-storage-key.md). One key holds the item list.
- [In-browser module operations](../../.icm/decisions/2026-12-08-in-browser-module-operations.md). Add, list, and update are calls inside the browser.

## Trade-offs

This shape gives up a server, shared data across browsers, and every open-question feature. Those features are extra fields, low-stock warnings, adjustment history, delete, archive, search, filter, sort, multiple locations, more than one person, accounts, roles, import, export, barcode, purchasing, suppliers, and sales.

Local Storage limits apply. Cleared site data removes the list. The list is per-browser only. The browser enforces a storage quota, and a write that exceeds that quota fails while the previous list stays in place.
