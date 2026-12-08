"use client";
import { useEffect, useState } from "react";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";
import { erroDoCampo, lerPixels, type Pixels } from "@/lib/pixel";

type Campo = { k: keyof Pixels; rotulo: string; dica: string; exemplo: string; onde: string };

const CAMPOS: Campo[] = [
  { k: "meta", rotulo: "Pixel da Meta (Facebook e Instagram)", dica: "Só números.", exemplo: "123456789012345", onde: "Gerenciador de Eventos da Meta → Fontes de dados → seu Pixel → ID do conjunto de dados." },
  { k: "tiktok", rotulo: "Pixel do TikTok", dica: "Letras e números.", exemplo: "C4ABCDEF1234567890", onde: "TikTok Ads → Ativos → Eventos → Gerenciar → seu Pixel → ID do Pixel." },
  { k: "ga4", rotulo: "Google Analytics 4", dica: "Começa com G-.", exemplo: "G-ABC123XYZ4", onde: "Google Analytics → Admin → Fluxos de dados → seu site → ID da métrica." },
  { k: "ads", rotulo: "Google Ads (ID da conversão)", dica: "Começa com AW-.", exemplo: "AW-123456789", onde: "Google Ads → Metas → Conversões → sua conversão de compra → Configuração da tag." },
  { k: "adsRotulo", rotulo: "Google Ads (rótulo da conversão de compra)", dica: "Aparece junto do ID, depois da barra.", exemplo: "AbC-dEfGhIjKlMn", onde: "Na mesma tela: send_to 'AW-123456789/RÓTULO'. Cole só a parte do RÓTULO." },
  { k: "gtm", rotulo: "Google Tag Manager (opcional)", dica: "Começa com GTM-.", exemplo: "GTM-ABC1234", onde: "Tag Manager → seu contêiner → ID no topo da tela. Use só se quiser gerenciar as tags por lá." },
];

const EVENTOS = [
  ["Visualização de página", "toda página aberta da loja"],
  ["Ver produto", "quando o cliente abre um produto"],
  ["Adicionar ao carrinho", "quando escolhe o tamanho e adiciona"],
  ["Iniciar checkout", "quando abre o carrinho para finalizar"],
  ["Compra", "quando o pagamento online é aprovado (Pix ou cartão)"],
  ["Lead", "quando o cliente envia o pedido pelo WhatsApp"],
  ["Contato", "quando clica em qualquer botão de WhatsApp"],
  ["Busca", "quando pesquisa um produto ou time"],
];

export default function PixelPagina() {
  const { loja, db } = useLoja();
  const [, setMsg] = useMsg();
  const [v, setV] = useState<Record<keyof Pixels, string>>({ meta: "", tiktok: "", ga4: "", ads: "", adsRotulo: "", gtm: "" });
  const [salvo, setSalvo] = useState<Pixels>({});
  const [carregou, setCarregou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erros, setErros] = useState<Partial<Record<keyof Pixels, string>>>({});
  const [semColuna, setSemColuna] = useState(false);

  useEffect(() => {
    db.from("lojas").select("pixels").eq("id", loja.id).maybeSingle().then(({ data, error }: { data: { pixels?: unknown } | null; error: unknown }) => {
      if (error) setSemColuna(true);
      const p = lerPixels(data?.pixels);
      setSalvo(p);
      setV({ meta: p.meta ?? "", tiktok: p.tiktok ?? "", ga4: p.ga4 ?? "", ads: p.ads ?? "", adsRotulo: p.adsRotulo ?? "", gtm: p.gtm ?? "" });
      setCarregou(true);
    });
  }, [db, loja.id]);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    const novos: Partial<Record<keyof Pixels, string>> = {};
    for (const c of CAMPOS) {
      const m = erroDoCampo(c.k, v[c.k]);
      if (m) novos[c.k] = m;
    }
    setErros(novos);
    if (Object.keys(novos).length) return setMsg("Confira os campos em vermelho.");
    if (v.adsRotulo.trim() && !v.ads.trim()) return setMsg("Para usar o rótulo da conversão, preencha também o ID do Google Ads.");
    const p = lerPixels(v);
    setOcupado(true);
    const { error } = await db.from("lojas").update({ pixels: Object.keys(p).length ? p : null }).eq("id", loja.id);
    setOcupado(false);
    if (error) return setMsg("Não consegui salvar. Tente de novo.");
    setSalvo(p);
    setMsg(Object.keys(p).length ? "Pixels salvos! Em alguns minutos já estão rastreando a sua loja." : "Pixels removidos.");
  }

  if (!carregou) return null;
  const ativos = CAMPOS.filter((c) => c.k !== "adsRotulo" && salvo[c.k]);

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub="Conecte os seus pixels para acompanhar as visitas e as vendas da loja nas suas campanhas.">Pixel de rastreamento</Titulo>

      {semColuna && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">Esse recurso ainda está sendo ativado na plataforma. Tente de novo em alguns minutos.</div>}

      <div className={`${card} flex flex-wrap items-center gap-2`}>
        <span className="text-sm font-bold text-zinc-800">Conectados agora:</span>
        {ativos.length ? ativos.map((c) => <Selo key={c.k} cor="verde">{c.rotulo.split(" (")[0]}</Selo>) : <Selo cor="cinza">Nenhum pixel ainda</Selo>}
      </div>

      <form onSubmit={salva} className={`${card} space-y-4`}>
        <p className="text-sm text-zinc-600">Cole só o <b>ID</b> de cada pixel (não o código inteiro). Pode preencher apenas os que você usa e deixar o resto em branco.</p>
        {CAMPOS.map((c) => (
          <label key={c.k} className="block space-y-1">
            <span className="text-sm font-bold text-zinc-800">{c.rotulo}</span>
            <input
              value={v[c.k]}
              onChange={(e) => {
                setV({ ...v, [c.k]: e.target.value });
                if (erros[c.k]) setErros({ ...erros, [c.k]: undefined });
              }}
              placeholder={`Ex.: ${c.exemplo}`}
              autoComplete="off"
              spellCheck={false}
              className={`${campo} font-mono ${erros[c.k] ? "!border-red-400" : ""}`}
            />
            {erros[c.k] ? <span className="block text-xs font-semibold text-red-600">{erros[c.k]}</span> : <span className="block text-xs text-zinc-500">{c.dica} {c.onde}</span>}
          </label>
        ))}
        <button disabled={ocupado} className={btnPreto}>{ocupado ? "Salvando..." : "Salvar pixels"}</button>
      </form>

      <div className={card}>
        <h2 className="text-base font-extrabold text-zinc-900">O que é rastreado automaticamente</h2>
        <ul className="mt-3 divide-y divide-zinc-100 text-sm">
          {EVENTOS.map(([n, d]) => (
            <li key={n} className="flex flex-wrap justify-between gap-x-4 py-2">
              <span className="font-semibold text-zinc-800">{n}</span>
              <span className="text-zinc-500">{d}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">Os valores são enviados em reais (BRL). A compra é contada uma única vez por pedido, e só quando o pagamento é aprovado. Pedidos fechados direto pelo WhatsApp entram como Lead, porque a Catalogol não sabe se o pagamento foi feito.</p>
      </div>

      <div className={card}>
        <h2 className="text-base font-extrabold text-zinc-900">Como conferir se está funcionando</h2>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
          <li>Salve o ID e abra a sua loja em outra aba.</li>
          <li>Meta: instale a extensão <b>Meta Pixel Helper</b> no Chrome, ou use “Testar eventos” no Gerenciador de Eventos.</li>
          <li>TikTok: use a extensão <b>TikTok Pixel Helper</b>, ou “Testar eventos” no Gerenciador.</li>
          <li>Google: use o modo de depuração do GA4 (DebugView) ou o Tag Assistant.</li>
          <li>Navegue, abra um produto e adicione ao carrinho. Os eventos aparecem em poucos segundos.</li>
        </ol>
        <p className="mt-3 text-xs text-zinc-500">Visitantes que recusam cookies ou usam bloqueadores de anúncio não são contados pelos pixels. Isso é normal em qualquer loja.</p>
      </div>
    </div>
  );
}
