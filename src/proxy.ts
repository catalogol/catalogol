import { NextResponse, type NextRequest } from "next/server";

const DOMINIO = "catalogol.com";
const RESERVADOS = new Set(["www", "app", "admin", "api", "painel", "mail"]);

/** nomedaloja.catalogol.com mostra o catálogo da loja (por baixo é /catalogo/nomedaloja). */
export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0].toLowerCase();
  if (!host.endsWith(`.${DOMINIO}`)) return NextResponse.next();
  const sub = host.slice(0, -(DOMINIO.length + 1));
  if (!sub || sub.includes(".") || RESERVADOS.has(sub)) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (pathname.startsWith("/api/")) return NextResponse.next();
  // os links internos do catálogo são /catalogo/slug/...: no subdomínio mostramos o endereço limpo
  const prefixo = `/catalogo/${sub}`;
  if ((pathname === prefixo || pathname.startsWith(`${prefixo}/`)) && (req.method === "GET" || req.method === "HEAD")) {
    const limpo = req.nextUrl.clone();
    limpo.pathname = pathname.slice(prefixo.length) || "/";
    return NextResponse.redirect(limpo, 308);
  }
  if (pathname.startsWith("/catalogo/")) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = `/catalogo/${sub}${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ["/((?!_next/|logo/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)"],
};
