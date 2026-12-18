import { notFound } from "next/navigation";
import { getLoja, getEscudosExtra, resolveTime, textoSobre } from "@/lib/loja";
import { ordenaLigas, LIGAS_PRINCIPAIS } from "@/lib/times";
import Rodape from "./_c/Rodape";
import IconeWhats from "./_c/IconeWhats";
import { whatsappInternacional } from "@/lib/format";
import { supabasePublico } from "@/lib/supabase/public";
import AvisoRotativo from "./_c/AvisoRotativo";
import { termosNicho } from "@/lib/padroes";
import Cabecalho from "./_c/Cabecalho";
import CarrinhoLateral from "./_c/CarrinhoLateral";
import Rastreio from "./_c/Rastreio";
import Pixels from "./_c/Pixels";
import { lerPixels } from "@/lib/pixel";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const loja = await getLoja((await params).slug);
  if (!loja) return { title: "Loja" };
  const v = loja.vitrine;
  const title = v.seoTitulo ?? loja.nome;
  const description = v.seoDescricao ?? (v.modoVenda === "site" ? `Conheça os produtos da ${loja.nome} e compre online.` : `Conheça os produtos da ${loja.nome} e faça seu pedido.`);
  return { title, description, openGraph: { title, description, siteName: loja.nome, type: "website" as const }, ...(v.favicon ? { icons: { icon: v.favicon, apple: v.favicon } } : {}) };
}

/** Cabeçalho preto (ou quase) usa o mesmo tom do rodapé, para os dois ficarem iguais. */
function pretoDoRodape(cor: string) {
  const m = /^#([0-9a-f]{6})$/i.exec(cor.trim());
  if (!m) return cor;
  const n = parseInt(m[1], 16);
  return Math.max(n >> 16, (n >> 8) & 255, n & 255) <= 0x20 ? "#0d0d0f" : cor;
}

export default async function LojaLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loja = await getLoja(slug);
  if (!loja) notFound();

  const avisos = (loja.aviso ?? "").split("\n").map((a) => a.trim()).filter(Boolean);
  const { data: filtros } = await supabasePublico().from("produtos").select("categoria,time_nome").eq("loja_id", loja.id).eq("ativo", true).limit(3000);
  const cont = new Map<string, number>();
  const nomesTimes = new Set<string>();
  for (const f of filtros ?? []) {
    if (f.categoria) cont.set(f.categoria, (cont.get(f.categoria) ?? 0) + 1);
    if (f.time_nome && loja.vitrine.nicho === "futebol") nomesTimes.add(f.time_nome);
  }
  const lnk = (k: string, v: string) => `/catalogo/${slug}?${k}=${encodeURIComponent(v)}#produtos`;
  const extras = await getEscudosExtra();
  const ligasDe = new Map<string, string[]>();
  for (const n of nomesTimes) {
    const l = resolveTime(n, extras).liga;
    ligasDe.set(l, [...(ligasDe.get(l) ?? []), n]);
  }
  // "Clubes": uma entrada por liga (sem Seleções); "Seleções": uma por seleção que a loja tem.
  const mn = loja.vitrine.menu;
  const clubes = !mn.clubes ? [] : ordenaLigas([...ligasDe.keys()].filter((l) => l !== "Seleções")).map((l) => ({ nome: l, href: lnk("liga", l) }));
  const selecoes = !mn.selecoes ? [] : (ligasDe.get("Seleções") ?? []).map((n) => ({ nome: resolveTime(n, extras).nome, href: lnk("time", n) })).sort((a, b) => a.nome.localeCompare(b.nome));
  const categorias = (mn.categorias ?? [...cont.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([nome]) => nome)).filter((c) => cont.has(c)).map((nome) => ({ nome, href: lnk("categoria", nome) }));
  const ligasRodape = ordenaLigas([...ligasDe.keys()]).filter((l) => LIGAS_PRINCIPAIS.includes(l) && l !== "Seleções").map((l) => ({ nome: l, href: lnk("liga", l) }));
  // Pixels do lojista (se a coluna ainda não existir, a consulta falha e a loja segue sem pixel).
  const { data: px } = await supabasePublico().from("lojas").select("pixels").eq("id", loja.id).maybeSingle();
  const pixels = lerPixels((px as { pixels?: unknown } | null)?.pixels);
  const whats = loja.whatsapp && loja.vitrine.mostrarWhats ? whatsappInternacional(loja.whatsapp) : null;

  return (
    <div className={`loja overflow-x-clip ${loja.vitrine.tema === "escuro" ? "tema-escuro" : ""}`} style={{ ["--cor" as string]: loja.cor_principal, ...(loja.vitrine.corPreco ? { ["--cor-preco" as string]: loja.vitrine.corPreco } : {}), ...(loja.vitrine.corBotao ? { ["--cor-botao" as string]: loja.vitrine.corBotao, ["--cor-botao-texto" as string]: textoSobre(loja.vitrine.corBotao) } : {}) }}>
      <AvisoRotativo frases={avisos} fundo={loja.cor_secundaria} texto={loja.vitrine.avisoTexto ?? textoSobre(loja.cor_secundaria)} />
      <Cabecalho slug={slug} nome={loja.nome} logo={loja.logo_url} logoAltura={loja.vitrine.logoAltura} cor={loja.cor_principal} fundo={pretoDoRodape(loja.header_cor)} corMenu={loja.vitrine.corMenu} categorias={categorias} clubes={clubes} selecoes={selecoes} buscar={termosNicho(loja.vitrine.nicho).buscar} />
      {children}
      <Rodape slug={slug} nome={loja.nome} whats={whats} ligas={ligasRodape} extras={loja.vitrine.politicasExtras} empresa={loja.vitrine.empresa} />
      <Rastreio lojaId={loja.id} slug={slug} />
      <Pixels cfg={pixels} slug={slug} nome={loja.nome} />
      <CarrinhoLateral slug={slug} cor={loja.cor_principal} />
      {whats && (
        <a
          href={`https://wa.me/${whats}?text=${encodeURIComponent(`Olá! Vim pelo catálogo da ${loja.nome}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-5 left-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg"
        >
          <IconeWhats tamanho={32} />
        </a>
      )}
    </div>
  );
}
