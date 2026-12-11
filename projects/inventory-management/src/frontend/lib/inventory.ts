const STORAGE_KEY = "inventory-management.items";

export type Item = {
  name: string;
  quantity: number;
};

export type InventoryError =
  | "empty-name"
  | "invalid-quantity"
  | "duplicate-name"
  | "not-found"
  | "storage-unavailable"
  | "invalid-stored-value";

export type InventoryListResult =
  | { ok: true; items: Item[] }
  | { ok: false; error: InventoryError };

export type InventoryMutationResult =
  | { ok: true; item: Item; items: Item[] }
  | { ok: false; error: InventoryError };

function isWholeQuantity(quantity: unknown): quantity is number {
  return (
    typeof quantity === "number" &&
    Number.isFinite(quantity) &&
    Number.isInteger(quantity) &&
    quantity >= 0
  );
}

function trimmedName(name: string): string | null {
  if (typeof name !== "string") {
    return null;
  }
  const trimmed = name.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isStoredItem(value: unknown): value is Item {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as { name?: unknown; quantity?: unknown };
  return typeof record.name === "string" && isWholeQuantity(record.quantity);
}

function readRaw():
  | { ok: true; raw: string | null }
  | { ok: false; error: "storage-unavailable" } {
  try {
    if (typeof localStorage === "undefined") {
      return { ok: false, error: "storage-unavailable" };
    }
    return { ok: true, raw: localStorage.getItem(STORAGE_KEY) };
  } catch {
    return { ok: false, error: "storage-unavailable" };
  }
}

function parseStored(
  raw: string,
): { ok: true; items: Item[] } | { ok: false; error: "invalid-stored-value" } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "invalid-stored-value" };
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, error: "invalid-stored-value" };
  }
  const items: Item[] = [];
  for (const entry of parsed) {
    if (!isStoredItem(entry)) {
      return { ok: false, error: "invalid-stored-value" };
    }
    const trimmed = entry.name.trim();
    if (trimmed.length === 0 || entry.name !== trimmed) {
      return { ok: false, error: "invalid-stored-value" };
    }
    if (items.some((item) => item.name.trim() === trimmed)) {
      return { ok: false, error: "invalid-stored-value" };
    }
    items.push({ name: entry.name, quantity: entry.quantity });
  }
  return { ok: true, items };
}

function readItems():
  | { ok: true; items: Item[] }
  | { ok: false; error: "storage-unavailable" | "invalid-stored-value" } {
  const stored = readRaw();
  if (!stored.ok) {
    return stored;
  }
  if (stored.raw === null) {
    return { ok: true, items: [] };
  }
  return parseStored(stored.raw);
}

function writeItems(
  items: Item[],
): { ok: true } | { ok: false; error: "storage-unavailable" } {
  const payload = JSON.stringify(items);
  try {
    if (typeof localStorage === "undefined") {
      return { ok: false, error: "storage-unavailable" };
    }
    localStorage.setItem(STORAGE_KEY, payload);
    return { ok: true };
  } catch {
    return { ok: false, error: "storage-unavailable" };
  }
}

export function listItems(): InventoryListResult {
  return readItems();
}

export function addItem(
  name: string,
  quantity: number,
): InventoryMutationResult {
  const trimmed = trimmedName(name);
  if (trimmed === null) {
    return { ok: false, error: "empty-name" };
  }
  if (!isWholeQuantity(quantity)) {
    return { ok: false, error: "invalid-quantity" };
  }

  const stored = readItems();
  if (!stored.ok) {
    return stored;
  }
  if (stored.items.some((item) => item.name.trim() === trimmed)) {
    return { ok: false, error: "duplicate-name" };
  }

  const item: Item = { name: trimmed, quantity };
  const items = [...stored.items, item];
  const written = writeItems(items);
  if (!written.ok) {
    return written;
  }
  return { ok: true, item, items };
}

export function updateQuantity(
  name: string,
  quantity: number,
): InventoryMutationResult {
  const trimmed = trimmedName(name);
  if (trimmed === null) {
    return { ok: false, error: "empty-name" };
  }
  if (!isWholeQuantity(quantity)) {
    return { ok: false, error: "invalid-quantity" };
  }

  const stored = readItems();
  if (!stored.ok) {
    return stored;
  }
  const index = stored.items.findIndex((item) => item.name.trim() === trimmed);
  if (index < 0) {
    return { ok: false, error: "not-found" };
  }

  const item: Item = { name: stored.items[index].name, quantity };
  const items = stored.items.map((entry, entryIndex) =>
    entryIndex === index ? item : entry,
  );
  const written = writeItems(items);
  if (!written.ok) {
    return written;
  }
  return { ok: true, item, items };
}
