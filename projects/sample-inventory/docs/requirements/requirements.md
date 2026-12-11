# Requirements: Sample Inventory

## Problem

Warehouse clerks update a spreadsheet after each receipt and each pick. Counts drift, and a picker can promise stock that is already gone.

## Users

- Warehouse clerk: record a receipt or a pick against a known SKU.
- Shift lead: see which SKUs are at or below their reorder point.

## In scope

- Create and edit a SKU with a name, unit, and reorder point.
- Record a receipt that increases on-hand quantity.
- Record a pick that decreases on-hand quantity and refuses a quantity larger than on-hand.
- Show a list of SKUs at or below the reorder point.

## Out of scope

- Purchase orders, suppliers, and invoicing.
- Barcode hardware, multiple warehouses, and user accounts.
- Forecasting.

## Success measures

- A receipt of 5 units moves on-hand from 0 to 5, and a following pick of 2 leaves 3.
- A pick larger than on-hand is rejected and leaves the count unchanged.
- A SKU whose on-hand quantity equals its reorder point appears on the low-stock list.

## Constraints

- Stack: Next.js, TypeScript, Tailwind CSS, PostgreSQL, Prisma.
- Project type: web application.
- One warehouse, one clerk workflow, no login in this version.

## Open questions

- Should the unit of measure be free text or a fixed list?
- Is a quantity of zero a valid reorder point?
