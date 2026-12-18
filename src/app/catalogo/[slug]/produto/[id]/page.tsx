import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import { brl } from "@/lib/format";
import { expandeTamanhos } from "@/lib/tamanhos";
import { getLoja, textoSobre } from "@/lib/loja";
import { lerMedidas } from "@/lib/medidas";
import AdicionaAoPedido from "./AdicionaAoPedido";
import Galeria from "./Galeria";
import EventoProduto from "./EventoProduto";
import CartaoProduto from "../../_c/CartaoProduto";
import Vitrine from "../../_c/Vitrine";

export const revalidate = 60;

export default async function Produto({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const loja = await getLoja(slug);
  if (!loja) notFound();
  const db = supabasePublico();
  const { data: p } = await db
    .from("produtos")
    .select("id,nome,preco,preco_antigo,descricao,tamanhos,temporada,categoria,time_nome,rastrear_estoque,estoque,produto_fotos(url,ordem)")
    .eq("id", id)
    .eq("loja_id", loja.id)
    .eq("ativo", true)
    .maybeSingle();
  if (!p) notFound();
  const fotos = [...(p.produto_fotos ?? [])].sort((a, b) => a.ordem - b.ordem).map((f) => f.url);
  const cor = loja.cor_principal;

  const desconto = p.preco != null && p.preco_antigo != null && p.preco_antigo > p.preco ? Math.round((1 - p.preco / p.preco_antigo) * 100) : 0;

  // "Você também pode gostar": mesma categoria, senão os mais novos.
  let q = db.from("produtos").select("id,nome,preco,categoria,produto_fotos(url,ordem)").eq("loja_id", loja.id).eq("ativo", true).neq("id", p.id).order("criado_em", { ascending: false }).limit(10);
  if (p.categoria) q = q.eq("categoria", p.categoria);
  const { data: rel } = await q;
  const relacionados = (rel ?? []).map((r) => ({
    id: r.id,
    nome: r.nome,
    preco: r.preco,
    categoria: r.categoria,
    foto: [...(r.produto_fotos ?? [])].sort((a, b) => a.ordem - b.ordem)[0]?.url ?? null,
  }));

  const { data: mj } = await db.from("lojas").select("medidas").eq("id", loja.id).maybeSingle();
  const medidas = lerMedidas((mj as { medidas?: unknown } | null)?.medidas);

  const descricao = p.descricao?.trim() || `${p.nome}. ${loja.vitrine.mostrarWhats ? "Envio para todo o Brasil — o pedido é finalizado pelo WhatsApp, onde combinamos pagamento e frete." : "Envio para todo o Brasil, com pagamento seguro por Pix ou cartão."}`;

  return (
    <div className="mx-auto w-full max-w-[2200px] px-4 py-5 sm:py-8 lg:px-10 xl:px-14">
      <EventoProduto item={{ id: p.id, nome: p.nome, preco: p.preco, categoria: p.categoria }} />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-10 lg:grid-cols-[minmax(0,500px)_minmax(0,620px)] lg:justify-center xl:gap-14">
        <div className="min-w-0 md:sticky md:top-20 md:self-start">
          <Galeria fotos={fotos} alt={p.nome} cor={cor} />
        </div>

        <div className="min-w-0 space-y-5">
          {p.categoria && (
            <Link href={`/catalogo/${slug}?categoria=${encodeURIComponent(p.categoria)}`} className="inline-block rounded-full px-4 py-1.5 text-sm font-extrabold uppercase" style={{ background: `${cor}1f`, color: cor }}>
              {p.categoria}
            </Link>
          )}
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{p.nome}</h1>

          <div className="flex flex-wrap items-center gap-3">
            {desconto > 0 && <span className="text-lg font-medium text-zinc-400 line-through">{brl(p.preco_antigo)}</span>}
            <span className="text-4xl font-extrabold tracking-tight" style={{ color: "var(--cor-preco, inherit)" }}>{brl(p.preco)}</span>
            {desconto > 0 && (
              <span className="rounded-lg px-3 py-1.5 text-sm font-extrabold" style={{ background: cor, color: textoSobre(cor) }}>-{desconto}% OFF</span>
            )}
          </div>

          <AdicionaAoPedido slug={slug} produto={{ id: p.id, nome: p.nome, preco: p.preco, foto: fotos[0] }} tamanhos={expandeTamanhos(p.tamanhos)} estoque={p.rastrear_estoque ? ((p.estoque ?? {}) as Record<string, number>) : null} cor={cor} personalizacao={loja.personalizacao_ativa ? Number(loja.personalizacao_valor) : null} mostrarWhats={loja.vitrine.mostrarWhats} />

          <details open className="group border-t border-zinc-200 pt-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-extrabold">
              Descrição <span className="text-xl" style={{ color: cor }}><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
            </summary>
            <p className="mt-3 whitespace-pre-line text-zinc-600">{descricao}</p>
          </details>

          {medidas && (
            <details className="group border-t border-zinc-200 pt-4">
              <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-extrabold">
                Tamanhos e medidas <span className="text-xl" style={{ color: cor }}><span className="group-open:hidden">+</span><span className="hidden group-open:inline">−</span></span>
              </summary>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-center text-sm">
                  <thead><tr className="border-b border-zinc-200"><th className="py-2 pr-3 text-left font-semibold text-zinc-500">Medida</th>{medidas.tamanhos.map((t, i) => <th key={i} className="px-2 py-2 font-extrabold">{t}</th>)}</tr></thead>
                  <tbody>{medidas.linhas.filter((l) => l.nome).map((l, i) => (<tr key={i} className="border-b border-zinc-100"><td className="py-2 pr-3 text-left font-medium text-zinc-600">{l.nome}</td>{l.valores.map((v, k) => <td key={k} className="px-2 py-2">{v || "—"}</td>)}</tr>))}</tbody>
                </table>
              </div>
              {medidas.obs && <p className="mt-2 text-xs text-zinc-500">{medidas.obs}</p>}
            </details>
          )}
        </div>
      </div>

      {relacionados.length > 0 && (
        <div className="mt-12">
          <Vitrine titulo="Você também pode gostar">
            {relacionados.map((r) => (
              <CartaoProduto key={r.id} slug={slug} p={r} cor={cor} largura="w-44 shrink-0 sm:w-56" />
            ))}
          </Vitrine>
        </div>
      )}
    </div>
  );
}
