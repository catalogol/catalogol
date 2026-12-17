import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import { getEscudosExtra, getLoja, resolveTime } from "@/lib/loja";
import { ordenaLigas, TODOS_TIMES, LIGAS_PRINCIPAIS } from "@/lib/times";
import Carrossel from "./_c/Carrossel";
import CartaoProduto, { type ProdutoCard } from "./_c/CartaoProduto";
import CompreTime, { type GrupoTimes } from "./_c/CompreTime";
import Vitrine from "./_c/Vitrine";
import { Ligas, PorCategoria, PorPeca } from "./_c/Ligas";
import Depoimentos from "./_c/Depoimentos";
import ComoRecebe from "./_c/ComoRecebe";
import Faq from "./_c/Faq";
import type { Banner } from "@/lib/loja";
import { expandeTamanhos } from "@/lib/tamanhos";
import { BannerFaixa } from "./_c/BannerImg";
import { faqPadrao, termosNicho, IMG_CATEGORIAS, IMG_LIGAS, LOJA_DEMO, DEPOIMENTOS_PADRAO } from "@/lib/padroes";

export const revalidate = 60;
const POR_PAGINA = 24;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ categoria?: string; liga?: string; time?: string; q?: string; pagina?: string; todas?: string }>;
};

type Linha = { id: string; nome: string; preco: number | null; categoria: string | null; tamanhos?: string | null; rastrear_estoque?: boolean | null; estoque?: unknown; produto_fotos: { url: string; ordem: number }[] | null };
const paraCard = (p: Linha): ProdutoCard => ({
  id: p.id,
  nome: p.nome,
  preco: p.preco,
  categoria: p.categoria,
  tamanhos: expandeTamanhos(p.tamanhos ?? null),
  estoque: p.rastrear_estoque ? ((p.estoque ?? {}) as Record<string, number>) : null,
  foto: [...(p.produto_fotos ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url ?? null,
});
const CAMPOS = "id,nome,preco,categoria,tamanhos,rastrear_estoque,estoque,produto_fotos(url,ordem)";

export default async function Catalogo({ params, searchParams }: Props) {
  const { slug } = await params;
  const { categoria, liga, time, q, pagina, todas } = await searchParams;
  const loja = await getLoja(slug);
  if (!loja) notFound();
  const db = supabasePublico();
  const cor = loja.cor_principal;
  const filtrando = !!(categoria || liga || time || q || todas);

  const pg = Math.max(1, Number(pagina) || 1);
  const [{ data: filtros }, extras] = await Promise.all([
    db.from("produtos").select("categoria,time_nome").eq("loja_id", loja.id).eq("ativo", true).limit(3000),
    getEscudosExtra(),
  ]);
  let consulta = db
    .from("produtos")
    .select(CAMPOS, { count: "exact" })
    .eq("loja_id", loja.id)
    .eq("ativo", true)
    .order("criado_em", { ascending: false })
    .range((pg - 1) * POR_PAGINA, pg * POR_PAGINA - 1);
  if (categoria) consulta = consulta.eq("categoria", categoria);
  if (time) consulta = consulta.eq("time_nome", time);
  if (liga) {
    const nomes = [...new Set((filtros ?? []).map((f) => f.time_nome).filter((n): n is string => !!n))].filter((n) => resolveTime(n, extras).liga === liga);
    consulta = consulta.in("time_nome", nomes.length ? nomes : ["__nenhum__"]);
  }
  if (q) consulta = consulta.ilike("nome", `%${q.replace(/[%,()]/g, " ").trim()}%`);
  const { data: produtos, count } = await consulta;

  // Categorias (com quantidade) e times da loja, agrupados por liga com escudo padronizado.
  const porCategoria = new Map<string, number>();
  const nomesTimes = new Set<string>();
  for (const f of filtros ?? []) {
    if (f.categoria) porCategoria.set(f.categoria, (porCategoria.get(f.categoria) ?? 0) + 1);
    if (f.time_nome) nomesTimes.add(f.time_nome);
  }
  const href = (p: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) sp.set(k, v);
    const s = sp.toString();
    return `/catalogo/${slug}${s ? "?" + s : ""}#produtos`;
  };
  const porLiga = new Map<string, Map<string, { nome: string; img: string | null; href: string }>>();
  for (const nome of nomesTimes) {
    const t = resolveTime(nome, extras);
    const lista = porLiga.get(t.liga) ?? new Map();
    if (!lista.has(t.chave)) lista.set(t.chave, { nome: t.nome, img: t.img, href: href({ time: nome }) });
    porLiga.set(t.liga, lista);
  }
  // "Compre por Time" mostra só os times que têm produto cadastrado (a loja de demonstração mostra todos).
  for (const t of slug === LOJA_DEMO ? TODOS_TIMES : []) {
    if (!LIGAS_PRINCIPAIS.includes(t.liga)) continue;
    const lista = porLiga.get(t.liga) ?? new Map();
    if (!lista.has(t.slug)) lista.set(t.slug, { nome: t.nome, img: extras[t.slug] ?? t.escudo, href: href({ time: t.nome }) });
    porLiga.set(t.liga, lista);
  }
  // Ícones de times: só as ligas principais e só os times que têm escudo (sem foto não aparece).
  const grupos: GrupoTimes[] = ordenaLigas([...porLiga.keys()].filter((l) => LIGAS_PRINCIPAIS.includes(l)))
    .map((l) => ({
      liga: l,
      times: [...porLiga.get(l)!.values()].filter((t) => !!t.img).sort((a, b) => a.nome.localeCompare(b.nome)),
    }))
    .filter((g) => g.times.length > 0);
  const vt = loja.vitrine;
  // Liga marcada como ativa aparece mesmo sem produto cadastrado nela.
  const ligasHome = ordenaLigas([...LIGAS_PRINCIPAIS]).filter((l) => !vt.ligas.ocultas.includes(l)).map((l) => ({ nome: l, href: href({ liga: l }), img: vt.imagens[`liga:${l}`] ?? (slug === LOJA_DEMO ? IMG_LIGAS[l] ?? null : null) }));
  const normCat = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const categoriasHome = [...new Map<string, number>([...vt.categorias.extras.map((c) => [c, 0] as [string, number]), ...porCategoria.entries()]).entries()].filter(([c]) => !vt.categorias.ocultas.includes(c)).sort((a, b) => b[1] - a[1]).map(([c]) => ({ nome: c, href: href({ categoria: c }), img: vt.imagens[`cat:${c}`] ?? (slug === LOJA_DEMO ? IMG_CATEGORIAS[normCat(c)] ?? null : null) }));

  const cards = (produtos ?? []).map((p) => paraCard(p as unknown as Linha));
  const totalPaginas = Math.ceil((count ?? 0) / POR_PAGINA);
  let lancamentos: ProdutoCard[] = [];
  if (!filtrando) {
    // Fileira "Lançamentos": o lojista escolhe os produtos em Produtos > Categorias; sem escolha, mostra os 12 mais novos.
    const ids = loja.vitrine.lancamentos;
    let data: unknown[] | null = null;
    if (ids.length) {
      const r = await db.from("produtos").select(CAMPOS).eq("loja_id", loja.id).eq("ativo", true).in("id", ids.slice(0, 60));
      const ordem = new Map(ids.map((id, i) => [id, i]));
      data = ((r.data ?? []) as unknown as { id: string }[]).sort((a, b) => (ordem.get(a.id) ?? 0) - (ordem.get(b.id) ?? 0)).slice(0, 12);
    }
    if (!data?.length && !loja.vitrine.lancamentosManual) data = (await db.from("produtos").select(CAMPOS).eq("loja_id", loja.id).eq("ativo", true).order("criado_em", { ascending: false }).limit(12)).data;
    lancamentos = (data ?? []).map((p) => paraCard(p as unknown as Linha));
  }
  // Home: uma fileira em carrossel por categoria (as maiores primeiro).
  let fileiras: { categoria: string; itens: ProdutoCard[] }[] = [];
  if (!filtrando) {
    const top = [...porCategoria.entries()].filter(([c]) => !vt.categorias.ocultas.includes(c) && c !== "Lançamentos").sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c]) => c);
    const respostas = await Promise.all(
      top.map((c) => db.from("produtos").select(CAMPOS).eq("loja_id", loja.id).eq("ativo", true).eq("categoria", c).order("criado_em", { ascending: false }).limit(14)),
    );
    fileiras = top
      .map((c, i) => ({ categoria: c, itens: (respostas[i].data ?? []).map((p) => paraCard(p as unknown as Linha)) }))
      .filter((f) => f.itens.length > 0);
  }
  // Banners: "topo" vira carrossel; "meio" são espalhados entre as seções; "fim" ficam antes das perguntas.
  const bannersTopo = loja.banners.filter((b) => !b.posicao || b.posicao === "topo");
  const bannersMeio = loja.banners.filter((b) => b.posicao === "meio");
  const bannersFim = loja.banners.filter((b) => b.posicao === "fim");
  const totalSecoes = 2 + fileiras.length; // após Lançamentos, após Compre por time, após cada fileira
  const pontos = new Map<number, Banner>();
  bannersMeio.forEach((b, j) => {
    let n = Math.max(0, Math.min(totalSecoes - 1, Math.round(((j + 1) * totalSecoes) / (bannersMeio.length + 1)) - 1));
    while (pontos.has(n) && n < totalSecoes - 1) n++;
    pontos.set(n, b);
  });
  const bannerApos = (n: number) => (pontos.has(n) ? <BannerFaixa b={pontos.get(n)!} padrao={loja.banner_modo} /> : null);
  const tn = termosNicho(vt.nicho);
  const futebol = vt.nicho === "futebol";
  const tituloGrade = q ? `Resultados para “${q}”` : liga ? liga : time ? time : categoria ? categoria : `Todas as ${tn.itens}`;

  return (
    <main className="mx-auto w-full max-w-[2200px] space-y-10 px-4 py-5 sm:py-8 lg:px-10 xl:px-14">
      {(filtros ?? []).length === 0 && (
        <div role="status" className="mx-auto max-w-2xl rounded-2xl border border-amber-200 bg-amber-50 px-5 py-6 text-center">
          <p className="text-lg font-extrabold text-amber-900">Estoque em atualização</p>
          <p className="mt-1 text-sm text-amber-800">Estamos atualizando o catálogo da loja. Volte em alguns instantes, os produtos já já estão de volta.</p>
        </div>
      )}
      {!filtrando && (
        <>
          <Carrossel banners={bannersTopo} padrao={loja.banner_modo} />
          {lancamentos.length > 0 && (
            <Vitrine grade={vt.layoutVitrines === "grade"} titulo="Lançamentos" subtitulo={`As ${tn.itens} que acabaram de chegar na loja.`}>
              {lancamentos.map((p) => (
                <CartaoProduto key={p.id} slug={slug} p={p} cor={cor} compra largura="w-[46%] shrink-0 sm:w-[23%]" />
              ))}
            </Vitrine>
          )}
          {bannerApos(0)}
          {futebol && <CompreTime grupos={grupos} cor={cor} />}
          {bannerApos(1)}
          {futebol && vt.ligas.visivel && <Ligas itens={ligasHome} cor={cor} />}
          {vt.categorias.visivel && <PorCategoria itens={categoriasHome} cor={cor} />}
          {!futebol && <PorPeca itens={vt.pecas.map((c) => ({ nome: c.nome, href: href({ categoria: c.categoria }), img: c.img }))} cor={cor} />}
          {fileiras.map((f, i) => (
            <div key={f.categoria} className="space-y-10">
              <Vitrine grade={vt.layoutVitrines === "grade"} titulo={f.categoria} verTodos={href({ categoria: f.categoria })}>
                {(vt.layoutVitrines === "grade" ? f.itens.slice(0, 8) : f.itens).map((p) => (
                  <CartaoProduto key={p.id} slug={slug} p={p} cor={cor} compra largura="w-[46%] shrink-0 sm:w-[23%]" />
                ))}
              </Vitrine>
              {bannerApos(i + 2)}
            </div>
          ))}
          <div className="text-center">
            <Link href={href({ todas: "1" })} className="inline-block rounded-full px-6 py-3 text-sm font-bold text-white" style={{ background: cor }}>
              Ver todas as {tn.itens}
            </Link>
          </div>
          {bannersFim.map((b, k) => (
            <BannerFaixa key={(b.url || b.titulo || "") + k} b={b} padrao={loja.banner_modo} />
          ))}
          <ComoRecebe itens={loja.recebe} />
          {vt.depoimentos.visivel && <Depoimentos itens={loja.depoimentos ?? (vt.mostrarWhats ? DEPOIMENTOS_PADRAO : DEPOIMENTOS_PADRAO.map((d) => ({ ...d, texto: d.texto.replace(" no WhatsApp", "") })))} />}
          <div id="duvidas" className="scroll-mt-24" />
          <Faq itens={loja.faq ?? faqPadrao(!vt.mostrarWhats, vt.nicho)} cor={cor} />
        </>
      )}

      {filtrando && (
        <section className="scroll-mt-24">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Compre por Categoria</h2>
            <span className="h-px flex-1 bg-zinc-200" />
          </div>
          <div className="sem-barra mt-4 flex gap-2 overflow-x-auto pb-1">
            <Link href={href({})} className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${!categoria ? "text-white" : "border-zinc-300 bg-white"}`} style={!categoria ? { background: cor, borderColor: cor } : undefined}>
              Todas
            </Link>
            {[...porCategoria.entries()].sort((a, b) => b[1] - a[1]).map(([c, n]) => (
              <Link key={c} href={href({ categoria: categoria === c ? undefined : c, time, todas })} className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold ${categoria === c ? "text-white" : "border-zinc-300 bg-white"}`} style={categoria === c ? { background: cor, borderColor: cor } : undefined}>
                {c} <span className="opacity-60">({n})</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {filtrando && (
      <section id="produtos" className="scroll-mt-24">
        <div className="flex items-center gap-4">
          <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{tituloGrade}</h2>
          <span className="h-px flex-1 bg-zinc-200" />
          {filtrando && <Link href={`/catalogo/${slug}`} className="text-sm font-semibold underline">Limpar filtros</Link>}
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
          {cards.map((p) => (
            <li key={p.id}><CartaoProduto slug={slug} p={p} cor={cor} compra /></li>
          ))}
        </ul>
        {cards.length === 0 && <p className="py-16 text-center text-zinc-500">Nenhum produto encontrado.</p>}
        {totalPaginas > 1 && (
          <div className="flex items-center justify-center gap-3 py-8 text-sm">
            {pg > 1 && <Link className="rounded-full border border-zinc-300 px-4 py-2 font-semibold" href={href({ categoria, liga, time, q, todas, pagina: String(pg - 1) })}>Anterior</Link>}
            <span className="text-zinc-500">Página {pg} de {totalPaginas}</span>
            {pg < totalPaginas && <Link className="rounded-full border border-zinc-300 px-4 py-2 font-semibold" href={href({ categoria, liga, time, q, todas, pagina: String(pg + 1) })}>Próxima</Link>}
          </div>
        )}
      </section>
      )}

    </main>
  );
}
