"use client";

import { useEffect, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { AppShell } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addItem,
  listItems,
  updateQuantity,
  type InventoryError,
  type InventoryMutationResult,
  type Item,
} from "@/lib/inventory";
import { INVENTORY_ERROR_MESSAGE } from "@/lib/messages";

function quantityFromField(value: string): number {
  const trimmed = value.trim();
  if (!/^(0|[1-9]\d*)$/.test(trimmed)) {
    return Number.NaN;
  }
  return Number(trimmed);
}

function quantityFieldId(name: string): string {
  return `quantity-for-${encodeURIComponent(name)}`;
}

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [error, setError] = useState<InventoryError | null>(null);
  const [listReady, setListReady] = useState(false);

  useEffect(() => {
    const result = listItems();
    if (result.ok) {
      setItems(result.items);
      setDrafts(
        Object.fromEntries(
          result.items.map((item) => [item.name, String(item.quantity)]),
        ),
      );
      setError(null);
      setListReady(true);
      return;
    }
    setItems([]);
    setDrafts({});
    setError(result.error);
    setListReady(false);
  }, []);

  function commit(result: InventoryMutationResult) {
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setItems(result.items);
    setDrafts((current) => {
      const next: Record<string, string> = {};
      for (const item of result.items) {
        next[item.name] =
          item.name === result.item.name
            ? String(result.item.quantity)
            : (current[item.name] ?? String(item.quantity));
      }
      return next;
    });
    setError(null);
    setListReady(true);
  }

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addItem(name.trim(), quantityFromField(quantity));
    if (result.ok) {
      setName("");
      setQuantity("");
    }
    commit(result);
  }

  function handleUpdate(itemName: string) {
    commit(updateQuantity(itemName, quantityFromField(drafts[itemName] ?? "")));
  }

  const units = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <MotionConfig reducedMotion="user">
      <AppShell>
          <a
            href="#stock"
            className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-md focus:bg-[#1a1814] focus:px-3 focus:py-2 focus:text-sm focus:text-[#f3efe6]"
          >
            Skip to stock
          </a>
          <header className="border-b border-[#e4dccb] px-5 py-6 md:px-10 md:py-8">
            <p className="text-[11px] font-medium tracking-[0.16em] text-[#5e564c] uppercase">
              Stock desk
            </p>
            <h1 className="mt-2 text-[1.75rem] leading-none font-medium tracking-[-0.03em] text-[#1c1915]">
              Inventory Management
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#4e473e]">
              On-hand quantities for this browser. Nothing leaves this device.
            </p>
          </header>

          <main
            id="stock"
            className="flex flex-1 flex-col gap-6 px-5 py-6 md:px-10 md:py-8"
          >
            <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2">
              <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase">
                  Items
                </p>
                <p className="mt-2 text-3xl font-medium tracking-[-0.04em] tabular-nums">
                  {listReady ? items.length : "—"}
                </p>
              </article>
              <article className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] px-5 py-4 shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
                <p className="text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase">
                  Units on hand
                </p>
                <p className="mt-2 text-3xl font-medium tracking-[-0.04em] tabular-nums">
                  {listReady ? units : "—"}
                </p>
              </article>
            </section>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-[#e7c8c2] bg-[#f8ece8] px-4 py-3 text-sm text-[#7a2e2e]"
              >
                {INVENTORY_ERROR_MESSAGE[error]}
              </p>
            ) : null}

            <section className="rounded-xl border border-[#e4dccb] bg-[#fffcf7] p-5 shadow-[0_1px_2px_rgba(28,25,21,0.04)] md:p-6">
              <div className="mb-5">
                <h2 className="text-base font-medium tracking-tight">
                  Add to stock
                </h2>
                <p className="mt-1 text-sm text-[#4e473e]">
                  A name can be used once. Quantity is a whole number, zero or
                  greater.
                </p>
              </div>
              <form
                onSubmit={handleAdd}
                className="grid max-w-3xl gap-4 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto] sm:items-end"
              >
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="item-name" className="text-sm font-medium">
                    Name
                  </label>
                  <Input
                    id="item-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="off"
                    className="h-10 bg-white"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="item-quantity"
                    className="text-sm font-medium"
                  >
                    Quantity
                  </label>
                  <Input
                    id="item-quantity"
                    value={quantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    inputMode="numeric"
                    autoComplete="off"
                    className="h-10 bg-white tabular-nums"
                  />
                </div>
                <Button type="submit" className="h-10 px-4">
                  Add item
                </Button>
              </form>
            </section>

            <section className="overflow-hidden rounded-xl border border-[#e4dccb] bg-[#fffcf7] shadow-[0_1px_2px_rgba(28,25,21,0.04)]">
              <div className="border-b border-[#e4dccb] px-5 py-4 md:px-6">
                <h2 className="text-base font-medium tracking-tight">On hand</h2>
              </div>
              {listReady && items.length === 0 ? (
                <div className="px-5 py-10 text-center md:px-6">
                  <p className="text-sm font-medium">No items yet.</p>
                  <p className="mt-1 text-sm text-[#4e473e]">
                    The list stays empty until you add the first item.
                  </p>
                </div>
              ) : null}
              {items.length > 0 ? (
                <>
                  <div className="hidden grid-cols-[minmax(0,1.4fr)_6rem_minmax(10rem,14rem)_auto] gap-4 border-b border-[#efe8da] px-6 py-2 text-[11px] font-medium tracking-[0.14em] text-[#5e564c] uppercase md:grid">
                    <span>Item</span>
                    <span className="text-right">On hand</span>
                    <span>Adjust</span>
                    <span className="sr-only">Action</span>
                  </div>
                  <ul className="flex list-none flex-col p-0">
                    {items.map((item) => {
                      const fieldId = quantityFieldId(item.name);
                      return (
                        <motion.li
                          key={item.name}
                          className="grid grid-cols-1 gap-3 border-b border-[#efe8da] px-5 py-4 last:border-b-0 md:grid-cols-[minmax(0,1.4fr)_6rem_minmax(10rem,14rem)_auto] md:items-end md:px-6"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.22 }}
                        >
                          <p className="font-medium break-words">{item.name}</p>
                          <p className="text-lg font-medium tabular-nums tracking-tight md:text-right md:text-base">
                            {item.quantity}
                          </p>
                          <div className="flex min-w-0 flex-col gap-1.5">
                            <label
                              htmlFor={fieldId}
                              className="text-sm font-medium md:sr-only"
                            >
                              Quantity for {item.name}
                            </label>
                            <Input
                              id={fieldId}
                              value={drafts[item.name] ?? String(item.quantity)}
                              onChange={(event) =>
                                setDrafts((current) => ({
                                  ...current,
                                  [item.name]: event.target.value,
                                }))
                              }
                              inputMode="numeric"
                              autoComplete="off"
                              className="h-10 bg-white tabular-nums"
                            />
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            className="h-10 w-fit bg-white"
                            onClick={() => handleUpdate(item.name)}
                          >
                            Update {item.name}
                          </Button>
                        </motion.li>
                      );
                    })}
                  </ul>
                </>
              ) : null}
            </section>
          </main>
      </AppShell>
    </MotionConfig>
  );
}
