import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import { brl } from "@/lib/format";

export const revalidate = 60;
const POR_PAGINA = 48;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ categoria?: string; time?: string; pagina?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const { data } = await supabasePublico().from("lojas").select("nome").eq("slug", slug).maybeSingle();
  return { title: data ? `${data.nome} | Catálogo` : "Catálogo" };
}

export default async function Catalogo({ params, searchParams }: Props) {
  const { slug } = await params;
  const { categoria, time, pagina } = await searchParams;
  const db = supabasePublico();

  const { data: loja } = await db.from("lojas").select("id,nome,cor_principal").eq("slug", slug).maybeSingle();
  if (!loja) notFound();

  const pg = Math.max(1, Number(pagina) || 1);
  let q = db
    .from("produtos")
    .select("id,nome,preco,produto_fotos(url,ordem)", { count: "exact" })
    .eq("loja_id", loja.id)
    .eq("ativo", true)
    .order("criado_em", { ascending: false })
    .range((pg - 1) * POR_PAGINA, pg * POR_PAGINA - 1);
  if (categoria) q = q.eq("categoria", categoria);
  if (time) q = q.eq("time_nome", time);
  const { data: produtos, count } = await q;

  const { data: filtros } = await db.from("produtos").select("categoria,time_nome").eq("loja_id", loja.id).eq("ativo", true).limit(2000);
  const categorias = [...new Set((filtros ?? []).map((f) => f.categoria).filter(Boolean))].sort() as string[];
  const times = [...new Set((filtros ?? []).map((f) => f.time_nome).filter(Boolean))].sort() as string[];

  const href = (p: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) sp.set(k, v);
    const s = sp.toString();
    return `/catalogo/${slug}${s ? "?" + s : ""}`;
  };
  const totalPaginas = Math.ceil((count ?? 0) / POR_PAGINA);

  return (
    <div style={{ ["--cor" as string]: loja.cor_principal }}>
      <header className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 text-white" style={{ background: "var(--cor)" }}>
        <Link href={`/catalogo/${slug}`} className="text-lg font-bold">{loja.nome}</Link>
        <Link href={`/catalogo/${slug}/carrinho`} className="rounded bg-white/20 px-3 py-1 text-sm font-semibold">Meu pedido</Link>
      </header>

      <main className="mx-auto max-w-6xl space-y-4 p-4">
        <nav className="flex flex-wrap gap-2 text-sm">
          <Link href={href({})} className={`rounded-full border px-3 py-1 ${!categoria ? "bg-zinc-900 text-white" : ""}`}>Todas</Link>
          {categorias.map((c) => (
            <Link key={c} href={href({ categoria: c, time })} className={`rounded-full border px-3 py-1 ${categoria === c ? "bg-zinc-900 text-white" : ""}`}>{c}</Link>
          ))}
        </nav>
        {times.length > 0 && (
          <nav className="flex gap-2 overflow-x-auto pb-1 text-xs">
            {times.map((t) => (
              <Link key={t} href={href({ categoria, time: time === t ? undefined : t })} className={`whitespace-nowrap rounded-full border px-3 py-1 ${time === t ? "bg-zinc-900 text-white" : ""}`}>{t}</Link>
            ))}
          </nav>
        )}

        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {(produtos ?? []).map((p) => {
            const foto = [...(p.produto_fotos ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url;
            return (
              <li key={p.id}>
                <Link href={`/catalogo/${slug}/produto/${p.id}`} className="block overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {foto ? <img src={foto} alt={p.nome} loading="lazy" className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-zinc-100" />}
                  <div className="p-2">
                    <p className="line-clamp-2 text-sm">{p.nome}</p>
                    <p className="font-bold" style={{ color: "var(--cor)" }}>{brl(p.preco)}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        {(produtos ?? []).length === 0 && <p className="py-12 text-center text-zinc-500">Nenhum produto encontrado.</p>}

        {totalPaginas > 1 && (
          <div className="flex items-center justify-center gap-3 py-4 text-sm">
            {pg > 1 && <Link className="rounded border px-3 py-1" href={href({ categoria, time, pagina: String(pg - 1) })}>Anterior</Link>}
            <span>Página {pg} de {totalPaginas}</span>
            {pg < totalPaginas && <Link className="rounded border px-3 py-1" href={href({ categoria, time, pagina: String(pg + 1) })}>Próxima</Link>}
          </div>
        )}
      </main>
    </div>
  );
}
