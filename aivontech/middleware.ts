import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { sanitizeInstituteNextPath } from "@/lib/utils";

const ACCESS_COOKIE = "aivontech_access_token";
const REFRESH_COOKIE = "aivontech_refresh_token";
const STUDENT_ACCESS_COOKIE = "aivontech_student_access_token";
const STUDENT_REFRESH_COOKIE = "aivontech_student_refresh_token";

const PROTECTED_PREFIXES = ["/dashboard", "/admin"];
const AUTH_PAGES = ["/login", "/signup"];

const STUDENT_PROTECTED_PREFIXES = ["/institute/student"];
const STUDENT_AUTH_PAGES = ["/institute/login", "/institute/signup"];

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const hasCompanySession =
    Boolean(request.cookies.get(ACCESS_COOKIE)?.value) ||
    Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  const hasStudentSession =
    Boolean(request.cookies.get(STUDENT_ACCESS_COOKIE)?.value) ||
    Boolean(request.cookies.get(STUDENT_REFRESH_COOKIE)?.value);

  // Student Portal isolation (uses ONLY student cookies; never interferes with admin/company)
  const isStudentProtected = STUDENT_PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  if (isStudentProtected && !hasStudentSession) {
    const safeNext = sanitizeInstituteNextPath(`${pathname}${search}`);
    const loginUrl = new URL("/institute/login", request.url);
    loginUrl.searchParams.set("next", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  const isStudentAuthPage = STUDENT_AUTH_PAGES.some((page) => pathname === page);
  if (isStudentAuthPage && hasStudentSession) {
    const safeNext = sanitizeInstituteNextPath(
      request.nextUrl.searchParams.get("next"),
      "/institute/student",
    );
    return NextResponse.redirect(new URL(safeNext, request.url));
  }

  // Company / Admin Portal isolation (uses ONLY company/admin cookies)
  const isAdminLogin = pathname === "/admin/login" || pathname.startsWith("/admin/login/");
  const isProtected =
    !isAdminLogin &&
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    );

  if (isProtected && !hasCompanySession) {
    const loginPath = pathname.startsWith("/admin") ? "/admin/login" : "/login";
    const loginUrl = new URL(loginPath, request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isAuthPage = AUTH_PAGES.some((page) => pathname === page);
  if (isAuthPage && hasCompanySession) {
    const requestedNext = request.nextUrl.searchParams.get("next");
    const safeInstituteNext =
      requestedNext &&
      (requestedNext === "/institute" || requestedNext.startsWith("/institute/")) &&
      !requestedNext.startsWith("//") &&
      !requestedNext.includes("\\")
        ? requestedNext
        : "/dashboard";
    return NextResponse.redirect(new URL(safeInstituteNext, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin",
    "/admin/:path*",
    "/login",
    "/signup",
    "/institute/student",
    "/institute/student/:path*",
    "/institute/login",
    "/institute/signup",
  ],
};
