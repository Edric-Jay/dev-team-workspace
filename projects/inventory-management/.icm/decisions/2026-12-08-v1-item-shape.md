# v1 item shape

## Decision

v1 stores only a name and a quantity. The other open questions remain product questions.

The name identifies the item. Two stored items cannot share a name, because no other field is stored.

## Reason

The accepted requirements cover recording a name and a quantity, showing the list, updating a quantity, and keeping those values in Local Storage. That acceptance does not answer the open questions.

## Rules out

A stored SKU, category, location, unit, notes, reorder point, separate id, or adjustment history. Low-stock warnings, delete, archive, search, filter, sort, multiple locations, accounts, roles, import, export, barcode, purchasing, suppliers, and sales stay unresolved product questions.
