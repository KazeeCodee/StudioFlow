import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getEnv } from "@/lib/env";

export async function updateSession(
  request: NextRequest,
  requestHeaders = new Headers(request.headers),
) {
  let response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  const env = getEnv();
  const cacheHeaders = new Headers();

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          const previousCookies = response.cookies.getAll();
          for (const [key, value] of Object.entries(headers)) cacheHeaders.set(key, value);
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));

          requestHeaders.set("cookie", request.cookies.toString());
          response = NextResponse.next({
            request: {
              headers: requestHeaders,
            },
          });

          cacheHeaders.forEach((value, key) => response.headers.set(key, value));
          previousCookies.forEach((cookie) => response.cookies.set(cookie));
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  await supabase.auth.getUser();

  return response;
}
