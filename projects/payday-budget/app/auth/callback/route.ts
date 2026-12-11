import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

function backToSignIn(origin: string, reason: string) {
  return NextResponse.redirect(new URL(`/?auth_error=${encodeURIComponent(reason)}`, origin));
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") === "/auth/reset" ? "/auth/reset" : "/overview";
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const providerError = url.searchParams.get("error_code") ?? url.searchParams.get("error");
  if (providerError) return backToSignIn(url.origin, providerError);
  if (!supabaseUrl || !supabaseKey || !code) {
    return NextResponse.redirect(new URL("/", url.origin));
  }
  const cookieStore = await cookies();
  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
      },
    },
  });
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return backToSignIn(url.origin, error.code ?? "link_invalid");
  return NextResponse.redirect(new URL(next, url.origin));
}
