import { NextResponse, type NextRequest } from "next/server";
import { ehHostDoKit } from "./lib/hosts";

// Caminhos que nunca viram página de cidade do Kit.
const RESERVADOS = new Set(["admin", "api", "kit", "revenda"]);

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Painel: sem cookie de sessão, vai para o login. A conferência completa acontece em cada página.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (pathname.startsWith("/admin/login")) return NextResponse.next();
    if (!req.cookies.get("ph_sessao")) return NextResponse.redirect(new URL("/admin/login", req.url));
    return NextResponse.next();
  }

  // Domínio do Kit (proteinhouseoficial.com.br): / e /<cidade> abrem as páginas do Kit Reset.
  if (ehHostDoKit(req.headers.get("host"))) {
    if (pathname === "/") return NextResponse.rewrite(new URL("/kit" + req.nextUrl.search, req.url));
    const partes = pathname.split("/").filter(Boolean);
    if (partes.length === 1 && !RESERVADOS.has(partes[0]) && /^[a-z0-9-]+$/i.test(partes[0])) {
      return NextResponse.rewrite(new URL(`/kit/${partes[0]}` + req.nextUrl.search, req.url));
    }
  }
  return NextResponse.next();
}

// Tudo, menos arquivos (com ponto) e os internos do Next.
export const config = { matcher: ["/((?!_next/|.*\\..*).*)"] };
