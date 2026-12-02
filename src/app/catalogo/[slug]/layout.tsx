import { notFound } from "next/navigation";
import { getLoja, getEscudosExtra, resolveTime, textoSobre } from "@/lib/loja";
import { ordenaLigas, LIGAS_PRINCIPAIS } from "@/lib/times";
import Rodape from "./_c/Rodape";
import { whatsappInternacional } from "@/lib/format";
import { supabasePublico } from "@/lib/supabase/public";
import AvisoRotativo from "./_c/AvisoRotativo";
import Cabecalho from "./_c/Cabecalho";
import CarrinhoLateral from "./_c/CarrinhoLateral";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const loja = await getLoja((await params).slug);
  return { title: loja ? `${loja.nome} | Catálogo` : "Catálogo" };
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
    if (f.time_nome) nomesTimes.add(f.time_nome);
  }
  const lnk = (k: string, v: string) => `/catalogo/${slug}?${k}=${encodeURIComponent(v)}#produtos`;
  const extras = await getEscudosExtra();
  const ligasDe = new Map<string, string[]>();
  for (const n of nomesTimes) {
    const l = resolveTime(n, extras).liga;
    ligasDe.set(l, [...(ligasDe.get(l) ?? []), n]);
  }
  // "Clubes": uma entrada por liga (sem Seleções); "Seleções": uma por seleção que a loja tem.
  const clubes = ordenaLigas([...ligasDe.keys()].filter((l) => l !== "Seleções")).map((l) => ({ nome: l, href: lnk("liga", l) }));
  const selecoes = (ligasDe.get("Seleções") ?? []).map((n) => ({ nome: resolveTime(n, extras).nome, href: lnk("time", n) })).sort((a, b) => a.nome.localeCompare(b.nome));
  const categorias = [...cont.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([nome]) => ({ nome, href: lnk("categoria", nome) }));
  const ligasRodape = ordenaLigas([...ligasDe.keys()]).filter((l) => LIGAS_PRINCIPAIS.includes(l) && l !== "Seleções").map((l) => ({ nome: l, href: lnk("liga", l) }));
  const whats = loja.whatsapp ? whatsappInternacional(loja.whatsapp) : null;

  return (
    <div className="loja overflow-x-clip" style={{ ["--cor" as string]: loja.cor_principal }}>
      <AvisoRotativo frases={avisos} fundo={loja.cor_secundaria} texto={textoSobre(loja.cor_secundaria)} />
      <Cabecalho slug={slug} nome={loja.nome} logo={loja.logo_url} cor={loja.cor_principal} fundo={loja.header_cor} categorias={categorias} clubes={clubes} selecoes={selecoes} />
      {children}
      <Rodape slug={slug} nome={loja.nome} whats={whats} ligas={ligasRodape} />
      <CarrinhoLateral slug={slug} cor={loja.cor_principal} />
      {whats && (
        <a
          href={`https://wa.me/${whats}?text=${encodeURIComponent(`Olá! Vim pelo catálogo da ${loja.nome}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-5 left-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg"
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11 11 0 0 0 3.2 17.3L2 22l4.8-1.2A11 11 0 1 0 20.5 3.5Zm-8.5 17a9 9 0 0 1-4.6-1.3l-.3-.2-2.8.7.8-2.7-.2-.3a9 9 0 1 1 7.1 3.8Zm5-6.7c-.3-.1-1.6-.8-1.9-.9s-.5-.1-.7.1-.8.9-.9 1.1-.3.2-.6.1a7.400 7.400 0 0 1-3.700-3.200c-.3-.5.3-.5.8-1.500.1-.2 0-.4 0-.5s-.7-1.700-1-2.300c-.3-.6-.5-.5-.7-.5h-.6a1.200 1.200 0 0 0-.9.4 3.700 3.700 0 0 0-1.100 2.700 6.400 6.400 0 0 0 1.400 3.400 14.600 14.600 0 0 0 5.600 4.900c2 .8 2.800.9 3.800.7a3.200 3.200 0 0 0 2.100-1.500 2.600 2.600 0 0 0 .2-1.500c-.1-.1-.3-.2-.6-.3Z" /></svg>
        </a>
      )}
    </div>
  );
}
