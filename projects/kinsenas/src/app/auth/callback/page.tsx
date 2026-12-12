import { Suspense } from "react";
import { AuthCallback } from "@/components/auth-callback";

export const metadata = { title: "Signing in" };

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<p role="status" className="p-6">Signing you in…</p>}>
      <AuthCallback />
    </Suspense>
  );
}
