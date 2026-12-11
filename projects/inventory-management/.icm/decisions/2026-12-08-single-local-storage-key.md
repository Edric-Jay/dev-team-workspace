# Single Local Storage key

## Decision

One Local Storage key, `inventory-management.items`, holds the whole item list. The value is a JSON array. Each element has a name and a quantity.

## Reason

The screen shows one list. Adding an item and updating a quantity replace that list, so one key is one read and one write.

## Rules out

A separate key per item, a second key for history or settings, and any store outside this browser.
