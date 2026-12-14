"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Wallet } from "lucide-react";

/**
 * The screen shown while Kinsenas starts. It is in the static HTML, so it appears on the first paint; its loops are CSS
 * (`.splash-*` in globals.css) and run before the JavaScript loads. Framer Motion only swaps the status line.
 */
export function SplashScreen({ message = "Loading your budget…" }: { message?: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="grid justify-items-center gap-5 text-center">
        <div className="relative grid place-items-center">
          {/* A soft ring breathes out from behind the mark. */}
          <span aria-hidden="true" className="splash-halo absolute h-16 w-16 rounded-[20px] bg-primary" />
          <span className="splash-mark relative grid h-16 w-16 place-items-center rounded-[20px] bg-primary text-primary-foreground shadow-lg shadow-primary/30">
            <Wallet aria-hidden="true" className="h-8 w-8" />
          </span>
        </div>
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-[-0.01em]">Kinsenas</h1>
          <p className="text-sm text-muted-foreground">Budget by payday, not by month.</p>
        </div>
        <div aria-hidden="true" className="relative h-1 w-32 overflow-hidden rounded-full bg-surface-muted">
          <span className="splash-bar absolute inset-y-0 left-0 w-1/3 rounded-full bg-primary" />
        </div>
        <div role="status" aria-live="polite" className="h-5 text-xs text-muted-foreground">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={message} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
              {message}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>
    </main>
  );
}
