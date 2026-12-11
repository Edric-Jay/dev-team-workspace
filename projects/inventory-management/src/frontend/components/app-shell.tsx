"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package } from "lucide-react";

const linkClass =
  "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e7d3a8]";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const onDashboard = pathname === "/dashboard";

  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#f3efe6] text-[#1c1915] md:flex-row">
      <aside className="flex items-center justify-between gap-6 border-b border-[#2a2622] bg-[#1a1814] px-5 py-4 text-[#f3efe6] md:w-60 md:flex-col md:items-stretch md:justify-start md:border-r md:border-b-0 md:px-4 md:py-6">
        <div className="flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-lg border border-[#c4a574]/70 text-[11px] font-semibold tracking-wide text-[#e7d3a8]">
            IM
          </span>
          <div>
            <p className="text-sm font-medium tracking-tight">Inventory</p>
            <p className="text-xs text-[#a3988c]">This browser</p>
          </div>
        </div>
        <nav aria-label="Sections" className="flex gap-2 md:mt-8 md:flex-col">
          <Link
            href="/dashboard"
            aria-current={onDashboard ? "page" : undefined}
            className={`${linkClass} ${
              onDashboard
                ? "bg-[#262320] text-[#f3efe6] shadow-[inset_2px_0_0_#c4a574]"
                : "text-[#d9d0c4] hover:bg-[#262320]"
            }`}
          >
            <LayoutDashboard className="size-4 text-[#e7d3a8]" aria-hidden="true" />
            Dashboard
          </Link>
          <Link
            href="/"
            aria-current={onDashboard ? undefined : "page"}
            className={`${linkClass} ${
              onDashboard
                ? "text-[#d9d0c4] hover:bg-[#262320]"
                : "bg-[#262320] text-[#f3efe6] shadow-[inset_2px_0_0_#c4a574]"
            }`}
          >
            <Package className="size-4 text-[#e7d3a8]" aria-hidden="true" />
            Stock
          </Link>
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
