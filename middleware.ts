import { NextResponse, type NextRequest } from "next/server";

// Primeira barreira: sem cookie de sessão, vai para o login.
// A conferência completa (assinatura e usuário ativo) acontece em cada página.
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/admin/login")) return NextResponse.next();
  if (!req.cookies.get("ph_sessao")) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin", "/admin/:path*"] };
