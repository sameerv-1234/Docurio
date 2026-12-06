import { NextResponse, type NextRequest } from "next/server";

// Kept inline so the edge middleware never imports the Node-only auth module.
const SESSION_COOKIE = "docurio_session";

const PROTECTED = [
  "/dashboard",
  "/subjects",
  "/viewer",
  "/quizzes",
  "/calendar",
  "/admin",
  "/teacher",
  "/cr",
  "/account",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isProtected = PROTECTED.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!hasSession && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|icon.svg|pdf.worker.min.mjs|favicon.ico).*)"],
};
