# Requirements: Inventory Management

## Problem

A person keeping stock cannot record items and quantities, see what is on hand, and update those quantities on one browser without a server.

## Users

- A person keeping stock. The job is to record items and quantities on one browser, see what is on hand, and update those quantities without a server.

## In scope

- Record an item and a quantity in the browser.
- See the items and the on-hand quantities.
- Update a quantity.
- The same browser shows those values again after a reload, using Local Storage.
- The interface is a Next.js web app using TypeScript, Tailwind CSS, shadcn/ui components, and Framer Motion for animation.

## Out of scope

- A server, API, or database.
- Accounts, sign-in, and more than one person sharing data.
- Sync across browsers or devices.
- Purchasing, suppliers, and sales orders.

## Success measures

- Creating an item shows its name and quantity in the list.
- Reloading the page shows that same item and quantity.
- Updating a quantity shows the new quantity.
- Reloading after an update still shows the new quantity.

## Constraints

- Stack: Next.js, TypeScript, Tailwind CSS, browser Local Storage, Framer Motion, shadcn/ui
- Project type: web
- Data stays in that browser's Local Storage.

## Open questions

- Whether an item has fields besides a name and a quantity, such as SKU, category, location, unit, notes, or a reorder point.
- Whether this version shows low-stock warnings.
- Whether quantity changes keep an adjustment history.
- Whether an item can be deleted or archived.
- Whether the list can be searched, filtered, or sorted.
- Whether stock is kept in more than one location.
- Whether more than one person, accounts, or roles are part of the product.
- Whether import, export, barcode, purchasing, suppliers, or sales are part of the product.
