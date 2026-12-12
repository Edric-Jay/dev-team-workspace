"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/**
 * Finishes an email link (confirm sign-up or reset password) in the browser.
 * This runs on the client so the app also works as a static export (the Android app).
 * The Supabase browser client keeps the PKCE code verifier, and it may already have
 * exchanged the code while starting up, so an existing session counts as success.
 * A full page load follows, so the workspace starts again with the new session.
 */
export function AuthCallback() {
  const params = useSearchParams();

  useEffect(() => {
    let cancel = false;
    const next = params.get("next") === "/auth/reset" ? "/auth/reset" : "/overview";
    const leave = (path: string) => {
      if (!cancel) window.location.replace(path);
    };
    const backToSignIn = (reason: string) => leave(`/?auth_error=${encodeURIComponent(reason)}`);

    async function finish() {
      const providerError = params.get("error_code") ?? params.get("error");
      if (providerError) return backToSignIn(providerError);
      const supabase = createBrowserSupabase();
      const code = params.get("code");
      if (!supabase || !code) return leave("/");
      const existing = await supabase.auth.getSession();
      if (!existing.data.session) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (error) return backToSignIn(error.code ?? "link_invalid");
      }
      leave(next);
    }

    finish().catch(() => backToSignIn("link_invalid"));
    return () => {
      cancel = true;
    };
  }, [params]);

  return <p role="status" className="p-6">Signing you in…</p>;
}
