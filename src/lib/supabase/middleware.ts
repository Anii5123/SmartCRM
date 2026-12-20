import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/leads",
  "/contacts",
  "/deals",
  "/tasks",
  "/reports",
  "/profile",
  "/reset-password",
  "/onboarding",
  "/team",
  "/settings",
];
const AUTH_PAGES = ["/login", "/signup", "/forgot-password"];

function clearSupabaseAuthCookies(request: NextRequest, response: NextResponse) {
  for (const cookie of request.cookies.getAll()) {
    if (cookie.name.startsWith("sb-")) {
      response.cookies.delete(cookie.name);
    }
  }
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isHome = pathname === "/";
  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.some((prefix) => pathname.startsWith(prefix));

  // If redirected back due to expired/invalid remote session, clear stale cookies and render /login
  if (
    pathname.startsWith("/login") &&
    request.nextUrl.searchParams.get("expired") === "1"
  ) {
    const response = NextResponse.next({ request });
    clearSupabaseAuthCookies(request, response);
    return response;
  }

  // Skip middleware auth work for public routes and API endpoints
  if (!isProtected && !isAuthPage && !isHome) {
    return NextResponse.next({ request });
  }

  const hasAuthCookie = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));

  // Fast-path redirect when no session cookie exists at all
  if (!hasAuthCookie && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!hasAuthCookie && (isAuthPage || isHome)) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const { NEXT_PUBLIC_SUPABASE_URL, supabasePublishableKey } = getPublicEnv();

  const supabase = createServerClient(
    NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(
          cookiesToSet: {
            name: string;
            value: string;
            options: CookieOptions;
          }[]
        ) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session locally; server components still enforce strict getUser()
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    const redirectResp = NextResponse.redirect(loginUrl);
    if (hasAuthCookie) {
      clearSupabaseAuthCookies(request, redirectResp);
    }
    return redirectResp;
  }

  if (!session && hasAuthCookie) {
    clearSupabaseAuthCookies(request, response);
  }

  if (session && (isAuthPage || isHome)) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashUrl);
  }

  return response;
}
