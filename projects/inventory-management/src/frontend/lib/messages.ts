import type { InventoryError } from "@/lib/inventory";

export const INVENTORY_ERROR_MESSAGE = {
  "empty-name": "Enter a name.",
  "invalid-quantity": "Enter a whole number, zero or greater.",
  "duplicate-name": "That name is already in the list.",
  "not-found": "That item is not in the list.",
  "storage-unavailable": "This browser cannot store the list.",
  "invalid-stored-value":
    "The stored list cannot be read. It was left unchanged.",
} as const satisfies Record<InventoryError, string>;
