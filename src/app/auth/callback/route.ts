import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getSafeInternalPath } from "@/lib/safe-redirect";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function buildRedirectUrl(request: NextRequest, pathname: string, error?: string) {
  const redirectUrl = request.nextUrl.clone();
  const target = new URL(pathname, request.nextUrl.origin);
  redirectUrl.pathname = target.pathname;
  redirectUrl.search = target.search;
  redirectUrl.hash = target.hash;

  if (error) {
    redirectUrl.searchParams.set("error", error);
  }

  return redirectUrl;
}

function redirectWithoutCache(url: URL) {
  const response = NextResponse.redirect(url);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type") as EmailOtpType | null;
  const nextPath = getSafeInternalPath(
    request.nextUrl.searchParams.get("next"),
    "/login",
  );
  const supabase = await createSupabaseServerClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      return redirectWithoutCache(buildRedirectUrl(request, nextPath));
    }
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });

    if (!error) {
      return redirectWithoutCache(buildRedirectUrl(request, nextPath));
    }
  }

  return redirectWithoutCache(
    buildRedirectUrl(request, nextPath, "auth_callback_failed"),
  );
}
