import { NextResponse, type NextRequest } from "next/server";

const DOMINIO = "catalogol.com";
const RESERVADOS = new Set(["www", "app", "admin", "api", "painel", "mail", "dominios"]);

// Domínio próprio -> slug da loja, com cache curto na memória (o proxy roda a cada visita).
const cache = new Map<string, { slug: string | null; ate: number }>();

async function slugDoDominioProprio(host: string): Promise<string | null> {
  const hit = cache.get(host);
  if (hit && hit.ate > Date.now()) return hit.slug;
  let slug: string | null = null;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (url && chave) {
      const r = await fetch(`${url}/rest/v1/lojas?select=slug&dominio_proprio=eq.${encodeURIComponent(host)}&ativa=eq.true&limit=1`, {
        headers: { apikey: chave, Authorization: `Bearer ${chave}` },
        signal: AbortSignal.timeout(3000),
      });
      if (r.ok) slug = ((await r.json()) as { slug: string }[])[0]?.slug ?? null;
      else return null; // erro: não guarda no cache
    }
  } catch {
    return null;
  }
  if (cache.size > 500) cache.clear();
  cache.set(host, { slug, ate: Date.now() + (slug ? 60_000 : 15_000) });
  return slug;
}

/** nomedaloja.catalogol.com (ou o domínio próprio da loja) mostra o catálogo (por baixo é /catalogo/nomedaloja). */
export async function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0].toLowerCase();
  let sub: string | null = null;
  if (host.endsWith(`.${DOMINIO}`)) {
    const s = host.slice(0, -(DOMINIO.length + 1));
    if (!s || s.includes(".") || RESERVADOS.has(s)) return NextResponse.next();
    sub = s;
  } else if (host === DOMINIO || host === "localhost" || host.endsWith(".vercel.app") || host.endsWith(".localhost") || !host.includes(".")) {
    return NextResponse.next();
  } else {
    sub = await slugDoDominioProprio(host);
    if (!sub) return NextResponse.next();
  }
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

// Só roda para domínio próprio de loja. Os subdomínios *.catalogol.com são resolvidos no next.config (sem invocar função).
export const config = {
  matcher: [
    {
      source: "/((?!_next/|logo/|api/|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
      missing: [{ type: "header", key: "host", value: "(.*\\.)?catalogol\\.com(:\\d+)?|localhost(:\\d+)?|.*\\.vercel\\.app" }],
    },
  ],
};
