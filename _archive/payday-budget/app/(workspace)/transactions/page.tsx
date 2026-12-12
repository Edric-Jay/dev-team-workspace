import { Suspense } from "react";
import { TransactionsScreen } from "@/components/screens";

export const metadata = { title: "Transactions" };

export default function TransactionsPage() {
  return (
    <Suspense fallback={<p role="status">Loading Transactions…</p>}>
      <TransactionsScreen />
    </Suspense>
  );
}
