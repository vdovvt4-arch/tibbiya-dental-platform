import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE, isDemoAvailable } from "@/lib/demo";

const PROTECTED = ["/dashboard", "/student", "/teacher", "/admin", "/favorites", "/settings", "/onboarding", "/pending", "/policy/accept"];

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const path = request.nextUrl.pathname;
  const isProtected = PROTECTED.some((p) => path === p || path.startsWith(p + "/"));

  if (isDemoAvailable()) {
    const demoRole = request.cookies.get(DEMO_COOKIE)?.value;
    if (demoRole && (demoRole === "student" || demoRole === "teacher" || demoRole === "admin")) {
      if (path === "/login") {
        const url = request.nextUrl.clone();
        url.pathname = "/dashboard";
        url.search = "";
        return NextResponse.redirect(url);
      }
      return response;
    }
    if (isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    }
    return response;
  }

  // تسريع فائق: إذا لم توجد كوكيز مصادقة Supabase أصلاً، لا تقم بأي اتصال شبكي خارجي
  const hasAuthCookie = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasAuthCookie) {
    if (isProtected) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    }
    return response;
  }

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // التحقق من الجلسة فعلياً عند /login و /dashboard لمنع أي حلقة توجيه بعد تسجيل الخروج
  const needsLiveCheck = path === "/login" || path === "/dashboard";
  let isAuthed = false;

  if (needsLiveCheck) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isAuthed = Boolean(user);

    if (!isAuthed) {
      for (const cookie of request.cookies.getAll()) {
        if (cookie.name.startsWith("sb-")) {
          response.cookies.delete(cookie.name);
        }
      }
    }
  } else {
    // التحقق المحلي السريع عبر JWT Claims بدلاً من طلب شبكي في كل تنقل
    const { data: claimsData } = await supabase.auth.getClaims();
    isAuthed = Boolean(claimsData?.claims?.sub);
  }

  if (!isAuthed && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  if (isAuthed && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
