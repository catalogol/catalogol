"use client";
import { useMsg } from "../Aviso";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { enviaImagem } from "@/lib/imagem";
import { publicaAgora } from "@/lib/revalida";
import type { Banner } from "@/lib/loja";
import { Acao } from "../ui";
import { BannerTexto } from "@/app/catalogo/[slug]/_c/BannerImg";
import { POLITICAS_IDS, politicaPadrao, faqPadrao, TIPOS_RECEBE, lerVitrine, type ConfigVitrine, type Depoimento, type ItemRecebe, type PerguntaFaq } from "@/lib/padroes";
import { LIGAS_PRINCIPAIS } from "@/lib/times";

type Estado = { id: string; slug: string; nome: string; logo_url: string | null; aviso: string; cor_principal: string; cor_secundaria: string; banners: Banner[]; banner_modo: "contido" | "tela_cheia"; header_cor: string; recebe: ItemRecebe[]; faq: PerguntaFaq[]; depoimentos: Depoimento[]; vitrine: ConfigVitrine };

/** Interruptor liga/desliga. */
function Interruptor({ ligado, onChange, rotulo }: { ligado: boolean; onChange: (v: boolean) => void; rotulo: string }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => onChange(!ligado)} className="flex items-center gap-3 text-sm font-semibold">
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${ligado ? "bg-[#0A5CFF]" : "bg-zinc-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${ligado ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
      {rotulo}
    </button>
  );
}

function BotaoArquivo({ rotulo, onFile, desabilitado, pequeno }: { rotulo: string; onFile: (f: File | undefined) => void; desabilitado?: boolean; pequeno?: boolean }) {
  return (
    <label className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 ${pequeno ? "px-3 py-1.5 text-xs" : "px-4 py-2.5 text-sm"} ${desabilitado ? "pointer-events-none opacity-50" : ""}`}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 16V4M6 10l6-6 6 6M4 20h16" /></svg>
      {rotulo}
      <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={desabilitado} onChange={(ev) => { onFile(ev.target.files?.[0]); ev.target.value = ""; }} />
    </label>
  );
}

const CORES_RAPIDAS = ["#0A5CFF", "#111111", "#ffffff", "#16A34A", "#DC2626", "#F59E0B", "#7C3AED", "#EC4899", "#0EA5E9", "#D4AF37"];
/** Seletor de cor moderno: bolinha com a cor, código hexadecimal editável e cores rápidas. */
function CampoCor({ rotulo, valor, onChange, dica, onReset, rotuloReset = "Voltar ao padrão" }: { rotulo: string; valor: string; onChange: (v: string) => void; dica?: string; onReset?: () => void; rotuloReset?: string }) {
  const [txt, setTxt] = useState(valor);
  useEffect(() => setTxt(valor), [valor]);
  const aplica = (v: string) => { setTxt(v); if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase()); };
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-zinc-900">{rotulo}</span>
        {onReset && <button type="button" onClick={onReset} className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200">{rotuloReset}</button>}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <label className="relative h-12 w-12 shrink-0 cursor-pointer overflow-hidden rounded-full border border-zinc-200 shadow-inner ring-2 ring-white" style={{ background: valor }} title="Escolher cor">
          <input type="color" value={valor} onChange={(ev) => onChange(ev.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </label>
        <input value={txt} onChange={(ev) => aplica(ev.target.value.startsWith("#") ? ev.target.value : `#${ev.target.value}`)} maxLength={7} spellCheck={false} className="w-28 rounded-xl border border-zinc-300 bg-zinc-50 px-3 py-2.5 font-mono text-sm uppercase text-zinc-900 outline-none focus:border-[#0A5CFF]" aria-label={`${rotulo} (código)`} />
        <div className="flex flex-wrap gap-1.5">
          {CORES_RAPIDAS.map((c) => (
            <button key={c} type="button" onClick={() => onChange(c.toLowerCase())} aria-label={c} className={`h-6 w-6 rounded-full border transition hover:scale-110 ${valor.toLowerCase() === c.toLowerCase() ? "ring-2 ring-[#0A5CFF] ring-offset-1" : "border-zinc-300"}`} style={{ background: c }} />
          ))}
        </div>
      </div>
      {dica && <p className="mt-2 text-xs text-zinc-500">{dica}</p>}
    </div>
  );
}

type Aba = "identidade" | "inicial" | "rodape";
const ABAS: { id: Aba; nome: string; dica: string }[] = [
  { id: "identidade", nome: "Identidade", dica: "Tema, logo e cores da loja." },
  { id: "inicial", nome: "Página inicial", dica: "Banners, barra do topo, categorias, ligas e perguntas." },
  { id: "rodape", nome: "Rodapé", dica: "Políticas e termos que aparecem no rodapé." },
];
const AbaAtual = createContext<Aba>("identidade");

function Secao({ titulo, aba, ordem, children }: { titulo: string; aba: Aba; ordem?: number; children: React.ReactNode }) {
  const [aberta, setAberta] = useState(false);
  const atual = useContext(AbaAtual);
  if (atual !== aba) return null;
  return (
    <section style={{ order: ordem ?? 0 }} className="rounded-2xl border border-zinc-200/80 bg-white shadow-sm">
      <button type="button" onClick={() => setAberta(!aberta)} aria-expanded={aberta} className="flex w-full items-center justify-between gap-3 p-4 text-left sm:p-5">
        <h2 className="text-base font-bold">{titulo}</h2>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 text-zinc-400 transition-transform ${aberta ? "rotate-180" : ""}`}><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {aberta && <div className="space-y-4 border-t border-zinc-100 p-4 sm:p-5">{children}</div>}
    </section>
  );
}

export default function Aparencia() {
  const [aba, setAba] = useState<Aba>("identidade");
  const router = useRouter();
  const db = supabaseBrowser();
  const [e, setE] = useState<Estado | null>(null);
  const [msg, setMsg] = useMsg();
  const [salvando, setSalvando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [categorias, setCategorias] = useState<[string, number][]>([]);
  const [semMigracao, setSemMigracao] = useState(false);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const base = "id,slug,nome,logo_url,aviso,cor_principal,cor_secundaria,banners,banner_modo,header_cor,recebe,faq";
    let { data } = await db.from("lojas").select(`${base},depoimentos,vitrine`).eq("dono_id", sessao.session.user.id).maybeSingle();
    if (!data) {
      // Colunas novas ainda não existem no banco (migração pendente): carrega o resto normalmente.
      ({ data } = await db.from("lojas").select(base).eq("dono_id", sessao.session.user.id).maybeSingle());
      if (data) setSemMigracao(true);
    }
    if (!data) return router.replace("/painel");
    const d = data as Record<string, unknown>;
    const { data: cats } = await db.from("produtos").select("categoria").eq("loja_id", data.id).eq("ativo", true).limit(3000);
    const cont = new Map<string, number>();
    for (const c of cats ?? []) if (c.categoria) cont.set(c.categoria, (cont.get(c.categoria) ?? 0) + 1);
    setCategorias([...cont.entries()].sort((a, b) => b[1] - a[1]));
    setE({ ...data, aviso: data.aviso ?? "", banners: Array.isArray(data.banners) ? data.banners : [], banner_modo: data.banner_modo ?? "contido", header_cor: data.header_cor ?? "#111111", recebe: Array.isArray(data.recebe) ? data.recebe : [], faq: Array.isArray(data.faq) ? data.faq : faqPadrao(false), depoimentos: Array.isArray(d.depoimentos) ? (d.depoimentos as Depoimento[]) : [], vitrine: lerVitrine(d.vitrine) } as Estado);
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function sobe(tipo: "logo" | "banner" | "mobile", arquivo: File | undefined, indice?: number) {
    if (!arquivo || !e) return;
    setOcupado(true);
    setMsg("Enviando imagem...");
    try {
      const { data: sessao } = await db.auth.getSession();
      const url = await enviaImagem(tipo === "logo" ? "logo" : "banner", arquivo, sessao.session!.access_token, tipo === "logo" ? 600 : tipo === "mobile" ? 1200 : 1920);
      if (tipo === "logo") setE({ ...e, logo_url: url });
      else if (tipo === "mobile") setE({ ...e, banners: e.banners.map((x, k) => (k === indice ? { ...x, mobile: url } : x)) });
      else setE({ ...e, banners: [...e.banners, { url, posicao: "topo", modo: e.banner_modo }] });
      setMsg("Imagem enviada. Clique em Salvar para publicar.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
    setOcupado(false);
  }

  async function subeVitrine(tipo: "imagem" | "favicon", chave: string, arquivo: File | undefined) {
    if (!arquivo || !e) return;
    setOcupado(true);
    setMsg("Enviando imagem...");
    try {
      const { data: sessao } = await db.auth.getSession();
      const url = await enviaImagem(tipo === "favicon" ? "logo" : "banner", arquivo, sessao.session!.access_token, tipo === "favicon" ? 256 : 1290);
      setE({ ...e, vitrine: tipo === "favicon" ? { ...e.vitrine, favicon: url } : { ...e.vitrine, imagens: { ...e.vitrine.imagens, [chave]: url } } });
      setMsg("Imagem enviada. Clique em Salvar para publicar.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
    setOcupado(false);
  }
  const tiraImagem = (chave: string) => {
    if (!e) return;
    const { [chave]: _x, ...resto } = e.vitrine.imagens;
    void _x;
    setE({ ...e, vitrine: { ...e.vitrine, imagens: resto } });
  };

  const [novaCat, setNovaCat] = useState("");
  const listaCats = (): [string, number][] => {
    if (!e) return categorias;
    const m = new Map<string, number>(categorias);
    for (const x of e.vitrine.categorias.extras) if (!m.has(x)) m.set(x, 0);
    return [...m.entries()];
  };
  function criaCategoria() {
    const nome = novaCat.trim();
    if (!e || !nome) return;
    if (listaCats().some(([c]) => c.toLowerCase() === nome.toLowerCase())) return setMsg("Essa categoria já existe.");
    setE({ ...e, vitrine: { ...e.vitrine, categorias: { ...e.vitrine.categorias, extras: [...e.vitrine.categorias.extras, nome] } } });
    setNovaCat("");
    setMsg("Categoria criada. Envie a imagem e clique em Salvar para publicar.");
  }
  async function renomeiaCategoria(antigo: string) {
    if (!e) return;
    const nome = (window.prompt("Novo nome da categoria:", antigo) ?? "").trim();
    if (!nome || nome === antigo) return;
    if (listaCats().some(([c]) => c.toLowerCase() === nome.toLowerCase() && c !== antigo)) return setMsg("Já existe uma categoria com esse nome.");
    setOcupado(true);
    const { error } = await db.from("produtos").update({ categoria: nome }).eq("loja_id", e.id).eq("categoria", antigo);
    setOcupado(false);
    if (error) return setMsg("Não consegui renomear: " + error.message);
    const v = e.vitrine;
    const imagens = { ...v.imagens };
    if (imagens[`cat:${antigo}`]) {
      imagens[`cat:${nome}`] = imagens[`cat:${antigo}`];
      delete imagens[`cat:${antigo}`];
    }
    setCategorias(categorias.map(([c, n]) => [c === antigo ? nome : c, n] as [string, number]));
    setE({ ...e, vitrine: { ...v, imagens, categorias: { ...v.categorias, ocultas: v.categorias.ocultas.map((x) => (x === antigo ? nome : x)), extras: v.categorias.extras.map((x) => (x === antigo ? nome : x)) } } });
    setMsg("Categoria renomeada nos produtos. Clique em Salvar para publicar o resto.");
  }
  function removeCategoria(nome: string) {
    if (!e) return;
    const { [`cat:${nome}`]: _x, ...imagens } = e.vitrine.imagens;
    void _x;
    setE({ ...e, vitrine: { ...e.vitrine, imagens, categorias: { ...e.vitrine.categorias, extras: e.vitrine.categorias.extras.filter((x) => x !== nome), ocultas: e.vitrine.categorias.ocultas.filter((x) => x !== nome) } } });
  }

  async function subeFotoFeedback(i: number, arquivo: File | undefined) {
    if (!arquivo || !e) return;
    setOcupado(true);
    setMsg("Enviando foto...");
    try {
      const { data: sessao } = await db.auth.getSession();
      const url = await enviaImagem("produto", arquivo, sessao.session!.access_token, 800);
      setE({ ...e, depoimentos: e.depoimentos.map((x, k) => (k === i ? { ...x, foto: url } : x)) });
      setMsg("Foto enviada. Clique em Salvar para publicar.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
    setOcupado(false);
  }

  async function salva() {
    if (!e) return;
    setSalvando(true);
    setMsg("Salvando...");
    const { error } = await db
      .from("lojas")
      .update({
        logo_url: e.logo_url,
        aviso: e.aviso.split("\n").map((x) => x.trim()).filter(Boolean).join("\n") || null,
        cor_principal: e.cor_principal,
        cor_secundaria: e.cor_secundaria,
        banner_modo: e.banner_modo,
        header_cor: e.header_cor,
        recebe: TIPOS_RECEBE.flatMap((t) => e.recebe.filter((r) => r.tipo === t.tipo).map((r) => ({ tipo: r.tipo, ...(r.texto?.trim() && r.texto.trim() !== t.texto ? { texto: r.texto.trim() } : {}) }))),
        faq: e.faq.map((q) => ({ p: q.p.trim(), r: q.r.trim() })).filter((q) => q.p && q.r),
        ...(semMigracao ? {} : {
          vitrine: e.vitrine,
          depoimentos: e.depoimentos.map((d) => ({ nome: d.nome.trim(), cidade: d.cidade.trim(), texto: d.texto.trim(), foto: d.foto })).filter((d) => d.nome && d.texto),
        }),
        banners: e.banners.map((b) => b.tipo === "texto" ? { url: "", tipo: "texto", etiqueta: (b.etiqueta ?? "").trim(), titulo: (b.titulo ?? "").trim(), descricao: (b.descricao ?? "").trim(), botoes: (b.botoes ?? []).map((x) => ({ texto: x.texto.trim(), ...(x.link?.trim() ? { link: x.link.trim() } : {}) })).filter((x) => x.texto).slice(0, 2), fundo: b.fundo ?? "#0d0d0f", corTexto: b.corTexto ?? "#ffffff", posicao: b.posicao ?? "topo" } : ({ url: b.url, ...(b.mobile ? { mobile: b.mobile } : {}), ...(b.link?.trim() ? { link: b.link.trim() } : {}), posicao: b.posicao ?? "topo", modo: b.modo ?? e.banner_modo })),
      })
      .eq("id", e.id);
    if (!error) await publicaAgora();
    setSalvando(false);
    setMsg(error ? error.message : "Salvo! Já está visível no seu catálogo.");
  }

  if (!e) return <main className="p-6">Carregando...</main>;
  const frases = e.aviso === "" ? [] : e.aviso.split("\n");
  const corAuto = (() => { const m = /^#([0-9a-f]{6})$/i.exec(e?.cor_secundaria ?? ""); if (!m) return "#ffffff"; const n = parseInt(m[1], 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 150 ? "#111111" : "#ffffff"; })();
  const move = (i: number, d: number) => {
    const b = [...e.banners];
    const j = i + d;
    if (j < 0 || j >= b.length) return;
    [b[i], b[j]] = [b[j], b[i]];
    setE({ ...e, banners: b });
  };
  const campo = "w-full rounded-lg border border-zinc-300 bg-transparent p-3";

  return (
    <AbaAtual.Provider value={aba}>
    <div className="flex max-w-2xl flex-col gap-5">
      <div className="mb-1">
        <h1 className="text-2xl font-extrabold tracking-tight">Layout da Loja</h1>
        <p className="mt-1 text-sm text-zinc-500">Tema, logo, cores, banners e textos da sua loja.</p>
      </div>

      <div className="sticky top-0 z-10 -mx-1 backdrop-blur bg-[#f3f6fc] px-1 py-2">
        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-2xl bg-zinc-200/60 p-1">
          {ABAS.map((a) => (
            <button key={a.id} role="tab" aria-selected={aba === a.id} type="button" onClick={() => setAba(a.id)} className={`rounded-xl px-2 py-2.5 text-sm font-bold transition ${aba === a.id ? "bg-white shadow-sm" : "text-zinc-500"}`}>{a.nome}</button>
          ))}
        </div>
        <p className="mt-2 px-1 text-xs text-zinc-500">{ABAS.find((a) => a.id === aba)?.dica}</p>
      </div>

      <Secao titulo="Layout dos produtos na home" aba="inicial" ordem={0}>
        <p className="mb-3 text-sm text-zinc-500">Como as seções de produtos (Lançamentos e cada categoria) aparecem na página inicial.</p>
        <div className="grid grid-cols-2 gap-3">
          {([["carrossel", "Carrossel", "Uma fileira que passa sozinha, de lado."], ["grade", "Em linhas", "Produtos um embaixo do outro, separados por categoria."]] as const).map(([k, nome, dica]) => (
            <button key={k} type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, layoutVitrines: k } })} className={`rounded-2xl border-2 p-3 text-left text-sm transition ${e.vitrine.layoutVitrines === k ? "border-[#0a5cff] shadow-md" : "border-zinc-200 hover:border-zinc-300"}`}>
              <span className="font-semibold">{nome}</span>
              <span className="mt-0.5 block text-xs text-zinc-500">{dica}</span>
            </button>
          ))}
        </div>
      </Secao>

      <Secao titulo="Menu do topo" aba="identidade" ordem={5}>
        <p className="text-sm text-zinc-500">Escolha o que aparece no menu do cabeçalho da loja (no celular, dentro do botão de três riscos).</p>
        <div className="flex flex-wrap gap-4">
          <Interruptor ligado={e.vitrine.menu.clubes} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, clubes: v } } })} rotulo={e.vitrine.menu.clubes ? "Clubes: aparece" : "Clubes: escondido"} />
          <Interruptor ligado={e.vitrine.menu.selecoes} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, selecoes: v } } })} rotulo={e.vitrine.menu.selecoes ? "Seleções: aparece" : "Seleções: escondido"} />
        </div>
        <p className="mt-3 text-sm font-bold">Categorias no menu</p>
        {e.vitrine.menu.categorias === null ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-zinc-600">Automático: as 6 categorias com mais produtos.</span>
            <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, categorias: [...listaCats()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c) } } })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-zinc-50">Escolher minhas categorias</button>
          </div>
        ) : (
          <div className="space-y-3">
            <ul className="space-y-2">
              {e.vitrine.menu.categorias.map((c, i, arr) => {
                const troca = (j: number) => { const n = [...arr]; [n[i], n[j]] = [n[j], n[i]]; setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, categorias: n } } }); };
                return (
                  <li key={c} className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm">
                    <span className="flex-1 font-semibold">{c}</span>
                    <button type="button" disabled={i === 0} onClick={() => troca(i - 1)} aria-label="Subir" className="h-8 w-8 rounded-lg border border-zinc-300 disabled:opacity-30">↑</button>
                    <button type="button" disabled={i === arr.length - 1} onClick={() => troca(i + 1)} aria-label="Descer" className="h-8 w-8 rounded-lg border border-zinc-300 disabled:opacity-30">↓</button>
                    <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, categorias: arr.filter((x) => x !== c) } } })} aria-label="Tirar do menu" className="h-8 w-8 rounded-lg border border-red-200 text-red-600">✕</button>
                  </li>
                );
              })}
              {e.vitrine.menu.categorias.length === 0 && <li className="text-sm text-zinc-500">Nenhuma categoria no menu.</li>}
            </ul>
            {listaCats().filter(([c]) => !e.vitrine.menu.categorias?.includes(c)).length > 0 && (
              <div>
                <p className="mb-1 text-xs text-zinc-500">Toque pra adicionar:</p>
                <div className="flex flex-wrap gap-2">
                  {listaCats().filter(([c]) => !e.vitrine.menu.categorias?.includes(c)).map(([c]) => (
                    <button key={c} type="button" disabled={(e.vitrine.menu.categorias?.length ?? 0) >= 12} onClick={() => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, categorias: [...(e.vitrine.menu.categorias ?? []), c] } } })} className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-40">+ {c}</button>
                  ))}
                </div>
              </div>
            )}
            <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, menu: { ...e.vitrine.menu, categorias: null } } })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold shadow-sm hover:bg-zinc-50">Voltar ao automático</button>
          </div>
        )}
        <p className="text-xs text-zinc-400">Lembre de clicar em Salvar no fim da página.</p>
      </Secao>

      <Secao titulo="Tipo de loja" aba="identidade" ordem={2}>
        <p className="mb-3 text-sm text-zinc-500">Camisas de time mostram "Escolha por time" e ligas. Os outros tipos (roupas, tênis, acessórios...) escondem isso e usam textos de produto.</p>
        <div className="grid grid-cols-2 gap-3">
          {([["futebol", "Camisas de time"], ["geral", "Outros produtos"]] as const).map(([k, nome]) => (
            <button key={k} type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, nicho: k } })} className={`rounded-2xl border-2 p-3 text-left text-sm font-semibold transition ${e.vitrine.nicho === k ? "border-[#0a5cff] shadow-md" : "border-zinc-200 hover:border-zinc-300"}`}>{nome}</button>
          ))}
        </div>
      </Secao>

      <Secao titulo="Tema da loja" aba="identidade" ordem={1}>
        <p className="mb-3 text-sm text-zinc-500">Escolha o fundo do seu catálogo. A mudança vale para toda a loja depois de salvar.</p>
        <div className="grid grid-cols-2 gap-3">
          {([["claro", "Claro", "#ffffff", "#111827", "#e5e7eb"], ["escuro", "Escuro", "#0d1017", "#f3f5f9", "#2a303d"]] as const).map(([k, nome, fundo, texto, borda]) => (
            <button key={k} type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, tema: k } })} className={`rounded-2xl border-2 p-3 text-left transition ${e.vitrine.tema === k ? "border-[#0a5cff] shadow-md" : "border-zinc-200 hover:border-zinc-300"}`}>
              <span className="mb-2 block overflow-hidden rounded-xl border" style={{ background: fundo, borderColor: borda }}>
                <span className="block h-4 border-b" style={{ background: e.header_cor || "#111111", borderColor: borda }} />
                <span className="flex gap-1.5 p-2.5">
                  {[0, 1, 2].map((n) => <span key={n} className="block flex-1 rounded-md" style={{ background: k === "claro" ? "#eef1f6" : "#1c212b", height: 38 }} />)}
                </span>
                <span className="block px-2.5 pb-2.5 text-[10px] font-bold" style={{ color: texto }}>Camisa Exemplo · R$ 150,00</span>
              </span>
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className={`grid h-4 w-4 place-items-center rounded-full border ${e.vitrine.tema === k ? "border-[#0a5cff] bg-[#0a5cff]" : "border-zinc-300"}`}>{e.vitrine.tema === k && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                {nome}
              </span>
            </button>
          ))}
        </div>
        <div className="mt-4 space-y-2 border-t border-zinc-100 pt-4 text-sm">
          <p className="font-semibold">Cor do cabeçalho (onde ficam a logo e o menu)</p>
          <div className="flex flex-wrap items-center gap-2">
            {([
              ["#111111", "Preto (padrão)"],
              ["#ffffff", "Cor do fundo do site"],
            ] as const).map(([cor, nome]) => (
              <button
                key={cor}
                type="button"
                onClick={() => setE({ ...e, header_cor: cor })}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${e.header_cor.toLowerCase() === cor ? "border-[#0A5CFF] bg-blue-50/60 ring-2 ring-[#0A5CFF]/15" : "border-zinc-300"}`}
              >
                <span className="h-5 w-5 rounded-full border border-zinc-300" style={{ background: cor }} />
                {nome}
              </button>
            ))}
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${["#111111", "#ffffff"].includes(e.header_cor.toLowerCase()) ? "border-zinc-300" : "border-[#0A5CFF] bg-blue-50/60 ring-2 ring-[#0A5CFF]/15"}`}>
              Outra cor
              <input type="color" value={e.header_cor} onChange={(ev) => setE({ ...e, header_cor: ev.target.value })} className="h-6 w-8 cursor-pointer rounded" />
            </label>
          </div>
          <p className="text-xs text-zinc-500">Os textos e ícones do cabeçalho ficam claros ou escuros sozinhos, conforme a cor escolhida. Se sua logo é escura, use o fundo claro; se é clara, use o preto.</p>
        </div>
      </Secao>

      <Secao titulo="Logotipo" aba="identidade" ordem={2}>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded bg-white p-2">
            {e.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.logo_url} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-zinc-500">Sem logo</span>}
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            <BotaoArquivo rotulo={e.logo_url ? "Trocar logotipo" : "Enviar logotipo"} desabilitado={ocupado} onFile={(f) => sobe("logo", f)} />
            {e.logo_url && <Acao tipo="remover" rotulo="Remover logo" onClick={() => setE({ ...e, logo_url: null })} />}
            <p className="text-zinc-500">PNG com fundo transparente fica melhor.</p>
          </div>
        </div>
        {e.logo_url && (
          <div className="mt-4 border-t border-zinc-100 pt-4">
            <div className="text-sm font-semibold text-zinc-700">Tamanho da logo no site</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {([["P", 32], ["M", 44], ["G", 60], ["GG", 80], ["XG", 100]] as [string, number][]).map(([r, h]) => (
                <button key={r} type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, logoAltura: h } })} className={`min-w-12 rounded-xl border-2 px-3 py-2 text-sm font-bold transition ${e.vitrine.logoAltura === h ? "border-[#0a5cff] bg-[#0a5cff]/5 text-[#0a5cff]" : "border-zinc-200 text-zinc-600 hover:border-zinc-300"}`}>{r}</button>
              ))}
              <span className="flex items-center gap-2 pl-2 text-xs text-zinc-500">
                <input type="range" min={28} max={120} value={e.vitrine.logoAltura} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, logoAltura: Number(ev.target.value) } })} className="w-32" />
                {e.vitrine.logoAltura}px
              </span>
            </div>
            <div className="mt-3 overflow-hidden rounded-xl" style={{ background: e.header_cor }}>
              <div className="flex items-center gap-4 px-4 py-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.logo_url} alt="Prévia da logo" style={{ height: e.vitrine.logoAltura, maxWidth: "60%" }} className="w-auto object-contain" />
              </div>
            </div>
            <p className="mt-2 text-xs text-zinc-500">A prévia usa a cor do cabeçalho. Escolha o tamanho, clique em Salvar e <a className="font-semibold text-[#0a5cff] underline" href={`/catalogo/${e.slug}`} target="_blank" rel="noreferrer">abra o catálogo</a> para conferir (pode levar até 1 minuto).</p>
          </div>
        )}
      
        <div className="flex flex-wrap items-center gap-4 border-t border-zinc-100 pt-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white p-2">
            {e.vitrine.favicon ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.vitrine.favicon} alt="Favicon" className="max-h-full max-w-full object-contain" /> : <span className="text-center text-[10px] text-zinc-400">Sem favicon</span>}
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            <p className="font-semibold">Favicon (ícone da aba do navegador)</p>
            <BotaoArquivo rotulo={e.vitrine.favicon ? "Trocar favicon" : "Enviar favicon"} desabilitado={ocupado || semMigracao} onFile={(f) => subeVitrine("favicon", "", f)} />
            {e.vitrine.favicon && <Acao tipo="remover" rotulo="Remover favicon" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, favicon: null } })} />}
            <p className="text-zinc-500">Tamanho ideal: <b>512 × 512 px</b> (quadrado), PNG com fundo transparente.</p>
          </div>
        </div>
      </Secao>

      <Secao titulo="Título e descrição nos buscadores e links" aba="identidade" ordem={4}>
        <p className="text-xs text-zinc-500">É o texto que aparece no Google e na prévia do link quando alguém compartilha a sua loja no WhatsApp ou Instagram. Deixe em branco para usar o texto automático.</p>
        <label className="block text-sm font-semibold">Título
          <input className={`${campo} mt-1 font-normal`} maxLength={70} placeholder={e.nome || "Nome da loja"} value={e.vitrine.seoTitulo ?? ""} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, seoTitulo: ev.target.value || null } })} />
          <span className="mt-1 block text-xs font-normal text-zinc-400">{(e.vitrine.seoTitulo ?? "").length}/70</span>
        </label>
        <label className="block text-sm font-semibold">Descrição
          <textarea className={`${campo} mt-1 font-normal`} rows={3} maxLength={200} placeholder={`Conheça os produtos da ${e.nome || "sua loja"} e compre online.`} value={e.vitrine.seoDescricao ?? ""} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, seoDescricao: ev.target.value || null } })} />
          <span className="mt-1 block text-xs font-normal text-zinc-400">{(e.vitrine.seoDescricao ?? "").length}/200</span>
        </label>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-xs font-semibold text-zinc-400">Prévia no Google</p>
          <p className="mt-1 truncate text-[17px] text-[#1a0dab]">{e.vitrine.seoTitulo || e.nome || "Nome da loja"}</p>
          <p className="truncate text-xs text-emerald-700">{e.slug}.catalogol.com</p>
          <p className="line-clamp-2 text-sm text-zinc-600">{e.vitrine.seoDescricao || `Conheça os produtos da ${e.nome || "sua loja"} e compre online.`}</p>
        </div>
      </Secao>

      <Secao titulo="Cores" aba="identidade" ordem={3}>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <CampoCor rotulo="Cor principal" dica="Preços, destaques e detalhes da loja." valor={e.cor_principal} onChange={(v) => setE({ ...e, cor_principal: v })} />
          <CampoCor rotulo="Botão de compra" dica="“Adicionar ao carrinho”, “Finalizar compra” e “Pagar”. Sem escolher, usa o padrão da loja." valor={e.vitrine.corBotao ?? e.cor_principal} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, corBotao: v } })} onReset={e.vitrine.corBotao ? () => setE({ ...e, vitrine: { ...e.vitrine, corBotao: null } }) : undefined} />
          <CampoCor rotulo="Cor dos valores" dica="Preços nos cards, na página do produto e no carrinho. Sem escolher, usa a cor principal." valor={e.vitrine.corPreco ?? e.cor_principal} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, corPreco: v } })} onReset={e.vitrine.corPreco ? () => setE({ ...e, vitrine: { ...e.vitrine, corPreco: null } }) : undefined} />
          <CampoCor rotulo="Ícones e textos do menu (topo)" dica="Menu, busca, carrinho e links do cabeçalho. Automática = branco em topo escuro e preto em topo claro." valor={e.vitrine.corMenu ?? "#ffffff"} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, corMenu: v } })} onReset={e.vitrine.corMenu ? () => setE({ ...e, vitrine: { ...e.vitrine, corMenu: null } }) : undefined} rotuloReset="Automática" />
        </div>
      </Secao>

      <Secao titulo="Políticas e termos do rodapé" aba="rodape" ordem={1}>
        <p className="text-xs text-zinc-500">Textos das páginas do rodapé (Sobre a loja, Trocas e devoluções, Prazo, Formas de pagamento e Dúvidas). Já vêm com um texto padrão: edite para refletir as regras da sua loja. Apagar o texto volta ao padrão.</p>
        {POLITICAS_IDS.map((b) => (
          <label key={b.id} className="block text-sm font-semibold">{b.t}
            <textarea
              rows={4}
              maxLength={4000}
              value={e.vitrine.politicas[b.id] ?? politicaPadrao(b.id, e.nome, !e.vitrine.mostrarWhats)}
              onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, politicas: { ...e.vitrine.politicas, [b.id]: ev.target.value } } })}
              className={`${campo} mt-1 font-normal`}
            />
          </label>
        ))}
        <div className="space-y-3 border-t border-zinc-100 pt-4">
          <p className="text-sm font-semibold">Dados da empresa no rodapé</p>
          <p className="text-xs text-zinc-500">Aparecem no rodapé da loja (exigência de transparência para loja online). Preencha o que tiver; campos vazios não aparecem.</p>
          {([["razao", "Razão social ou nome", "Ex.: Minha Loja LTDA"], ["cnpj", "CNPJ ou CPF", "00.000.000/0001-00"], ["email", "E-mail de contato", "contato@minhaloja.com"], ["endereco", "Endereço", "Rua, número, cidade - UF"]] as const).map(([k, rot, ph]) => (
            <label key={k} className="block text-sm font-semibold">{rot}
              <input value={e.vitrine.empresa[k]} maxLength={k === "endereco" ? 200 : 120} placeholder={ph} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, empresa: { ...e.vitrine.empresa, [k]: ev.target.value } } })} className={`${campo} mt-1 font-normal`} />
            </label>
          ))}
        </div>
        <div className="space-y-3 border-t border-zinc-100 pt-4">
          <p className="text-sm font-semibold">Suas páginas</p>
          {e.vitrine.politicasExtras.map((b, i) => (
            <div key={b.id} className="space-y-2 rounded-xl border border-zinc-200 p-3">
              <div className="flex gap-2">
                <input value={b.t} maxLength={60} placeholder="Título (ex.: Política de privacidade)" onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, politicasExtras: e.vitrine.politicasExtras.map((x, k) => (k === i ? { ...x, t: ev.target.value } : x)) } })} className={`${campo} flex-1`} />
                <Acao tipo="remover" rotulo="Excluir" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, politicasExtras: e.vitrine.politicasExtras.filter((_, k) => k !== i) } })} />
              </div>
              <textarea rows={5} maxLength={6000} value={b.x} placeholder="Escreva o texto desta página" onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, politicasExtras: e.vitrine.politicasExtras.map((x, k) => (k === i ? { ...x, x: ev.target.value } : x)) } })} className={campo} />
            </div>
          ))}
          {e.vitrine.politicasExtras.length < 10 && (
            <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, politicasExtras: [...e.vitrine.politicasExtras, { id: `p${Date.now().toString(36)}`, t: "", x: "" }] } })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">+ Adicionar nova política</button>
          )}
          <p className="text-xs text-zinc-500">Cada página criada aparece no rodapé da loja, em Institucional. Páginas sem título não aparecem.</p>
        </div>
      </Secao>

      <Secao titulo="Barra rotativa no topo" aba="inicial" ordem={2}>
        <p className="text-xs text-zinc-500">Frases que passam uma de cada vez, uma depois da outra (ex.: “Parcele em até 3x sem juros”, “Frete grátis acima de R$ 299”). Deixe vazio para esconder a barra.</p>
        {frases.map((f, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={f}
              onChange={(ev) => setE({ ...e, aviso: frases.map((x, k) => (k === i ? ev.target.value : x)).join("\n") })}
              placeholder={`Frase ${i + 1}`}
              maxLength={90}
              className={`${campo} flex-1`}
            />
            <Acao tipo="remover" rotulo="Excluir" onClick={() => setE({ ...e, aviso: frases.filter((_, k) => k !== i).join("\n") })} />
          </div>
        ))}
        <button type="button" onClick={() => setE({ ...e, aviso: frases.length ? e.aviso + "\n" : " " })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">+ Adicionar frase</button>
        <div className="space-y-2 border-t border-zinc-100 pt-4 text-sm">
          <p className="font-semibold">Cor da barra</p>
          <div className="flex flex-wrap items-center gap-2">
            {([["#111111", "Preto"], ["#ffffff", "Branco"], [e.cor_principal, "Cor principal"]] as const).map(([cor, nome]) => (
              <button key={nome} type="button" onClick={() => setE({ ...e, cor_secundaria: cor })} className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${e.cor_secundaria.toLowerCase() === cor.toLowerCase() ? "border-[#0A5CFF] bg-blue-50/60 ring-2 ring-[#0A5CFF]/15" : "border-zinc-300"}`}>
                <span className="h-5 w-5 rounded-full border border-zinc-300" style={{ background: cor }} />
                {nome}
              </button>
            ))}
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 font-semibold">
              Outra cor
              <input type="color" value={e.cor_secundaria} onChange={(ev) => setE({ ...e, cor_secundaria: ev.target.value })} className="h-6 w-8 cursor-pointer rounded" />
            </label>
          </div>
          <p className="pt-1 font-semibold">Cor da escrita</p>
          <div className="flex flex-wrap items-center gap-2">
            {([[null, "Automática"], ["#ffffff", "Branco"], ["#111111", "Preto"]] as const).map(([cor, nome]) => (
              <button key={nome} type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, avisoTexto: cor } })} className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${e.vitrine.avisoTexto === cor ? "border-[#0A5CFF] bg-blue-50/60 ring-2 ring-[#0A5CFF]/15" : "border-zinc-300"}`}>
                {cor && <span className="h-5 w-5 rounded-full border border-zinc-300" style={{ background: cor }} />}
                {nome}
              </button>
            ))}
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 px-3 py-2 font-semibold">
              Outra cor
              <input type="color" value={e.vitrine.avisoTexto ?? corAuto} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, avisoTexto: ev.target.value } })} className="h-6 w-8 cursor-pointer rounded" />
            </label>
          </div>
          <div className="overflow-hidden rounded-xl text-center text-xs font-bold" style={{ background: e.cor_secundaria, color: e.vitrine.avisoTexto ?? corAuto }}>
            <div className="px-3 py-2">{frases.find((f) => f.trim()) || "Prévia da barra"}</div>
          </div>
          <p className="text-xs text-zinc-500">Em Automática, a escrita fica clara ou escura sozinha conforme o fundo. Clique em Salvar para publicar.</p>
        </div>
      </Secao>


      {semMigracao && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Para editar feedbacks, ligas e categorias, falta rodar a migração <b>migracao-vitrine.sql</b> no Supabase. Enquanto isso, essas opções ficam desativadas.</p>
      )}

      <Secao titulo="Ligas (campeonatos)" aba="inicial" ordem={4}>
        <p className="text-xs text-zinc-500">Os cartões de campeonato da página inicial. Ela vem desligada e sem imagens. Ao ligar, cada cartão aparece só com o nome da liga. Escolha as ligas que quer mostrar e, se quiser, envie a arte de cada uma em “Trocar imagem”, no tamanho no tamanho <b>800 × 500 px</b> (proporção 8:5, horizontal, JPG, PNG ou WebP).</p>
        <Interruptor ligado={e.vitrine.ligas.visivel} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, ligas: { ...e.vitrine.ligas, visivel: v } } })} rotulo={e.vitrine.ligas.visivel ? "Seção visível na loja" : "Seção escondida"} />
        <div className={`grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 ${e.vitrine.ligas.visivel ? "" : "pointer-events-none opacity-40"}`}>
          {LIGAS_PRINCIPAIS.map((l) => {
            const on = !e.vitrine.ligas.ocultas.includes(l);
            return (
              <div key={l} className={`space-y-2 rounded-lg border p-2.5 font-semibold ${on ? "border-[#0A5CFF] bg-blue-50/60" : "border-zinc-200 text-zinc-400"}`}>
                <label className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={on} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, ligas: { ...e.vitrine.ligas, ocultas: ev.target.checked ? e.vitrine.ligas.ocultas.filter((x) => x !== l) : [...e.vitrine.ligas.ocultas, l] } } })} />
                  {l}
                </label>
                <div className="flex flex-col items-stretch gap-2 [&_label]:justify-center">
                    <div className="aspect-[8/5] w-full overflow-hidden rounded bg-zinc-100">{e.vitrine.imagens[`liga:${l}`] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.vitrine.imagens[`liga:${l}`]} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[10px] text-zinc-400">padrão</span>}</div>
                    <BotaoArquivo pequeno rotulo="Trocar imagem" desabilitado={ocupado || semMigracao} onFile={(f) => subeVitrine("imagem", `liga:${l}`, f)} />
                    {e.vitrine.imagens[`liga:${l}`] && <button type="button" onClick={() => tiraImagem(`liga:${l}`)} className="text-xs text-red-700 underline">Remover imagem</button>}
                  </div>
              </div>
            );
          })}
        </div>
      </Secao>

      <Secao titulo="Categorias" aba="inicial" ordem={3}>
        <p className="text-xs text-zinc-500">Os cartões “Compre por Categoria” e as fileiras de produtos por categoria na página inicial. Ela vem desligada e sem imagens. Ao ligar, cada cartão aparece só com o nome da categoria. Desmarque as que não quer mostrar. Categorias novas, que chegarem depois, aparecem sozinhas. Em “Trocar imagem”, envie a arte de cada categoria no tamanho <b>800 × 500 px</b> (proporção 8:5, horizontal, JPG, PNG ou WebP).</p>
        <Interruptor ligado={e.vitrine.categorias.visivel} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, categorias: { ...e.vitrine.categorias, visivel: v } } })} rotulo={e.vitrine.categorias.visivel ? "Seção visível na loja" : "Seção escondida"} />
        <div className="flex flex-wrap gap-2">
          <input value={novaCat} onChange={(ev) => setNovaCat(ev.target.value)} onKeyDown={(ev) => ev.key === "Enter" && criaCategoria()} placeholder="Nome da nova categoria" className="min-w-0 flex-1 rounded-xl border border-zinc-300 px-3 py-2 text-sm" />
          <button type="button" onClick={criaCategoria} className="rounded-xl bg-[#0A5CFF] px-4 py-2 text-sm font-semibold text-white">+ Nova categoria</button>
        </div>
        {listaCats().length === 0 ? (
          <p className="text-sm text-zinc-500">Sua loja ainda não tem categorias. Crie a primeira acima.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, categorias: { ...e.vitrine.categorias, ocultas: [] } } })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">Marcar todas</button>
              <button type="button" onClick={() => setE({ ...e, vitrine: { ...e.vitrine, categorias: { ...e.vitrine.categorias, ocultas: listaCats().map(([c]) => c) } } })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">Desmarcar todas</button>
            </div>
            <div className={`grid grid-cols-1 gap-2 text-sm sm:grid-cols-2 ${e.vitrine.categorias.visivel ? "" : "pointer-events-none opacity-40"}`}>
              {listaCats().map(([c, n]) => {
                const on = !e.vitrine.categorias.ocultas.includes(c);
                return (
                  <div key={c} className={`space-y-2 rounded-lg border p-2.5 font-semibold ${on ? "border-[#0A5CFF] bg-blue-50/60" : "border-zinc-200 text-zinc-400"}`}>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input type="checkbox" checked={on} onChange={(ev) => setE({ ...e, vitrine: { ...e.vitrine, categorias: { ...e.vitrine.categorias, ocultas: ev.target.checked ? e.vitrine.categorias.ocultas.filter((x) => x !== c) : [...e.vitrine.categorias.ocultas, c] } } })} />
                      <span className="flex-1">{c}</span>
                      <span className="text-xs font-normal text-zinc-400">{n}</span>
                    </label>
                    <div className="flex gap-3 text-xs">
                      <button type="button" disabled={ocupado} onClick={() => renomeiaCategoria(c)} className="font-semibold text-[#0A5CFF] underline">Renomear</button>
                      {n === 0 ? <button type="button" onClick={() => removeCategoria(c)} className="text-red-700 underline">Excluir</button> : <span className="font-normal text-zinc-400">Para excluir, mude os produtos de categoria</span>}
                    </div>
                    <div className="flex flex-col items-stretch gap-2 [&_label]:justify-center">
                    <div className="aspect-[8/5] w-full overflow-hidden rounded bg-zinc-100">{e.vitrine.imagens[`cat:${c}`] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.vitrine.imagens[`cat:${c}`]} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[10px] text-zinc-400">padrão</span>}</div>
                    <BotaoArquivo pequeno rotulo="Trocar imagem" desabilitado={ocupado || semMigracao} onFile={(f) => subeVitrine("imagem", `cat:${c}`, f)} />
                    {e.vitrine.imagens[`cat:${c}`] && <button type="button" onClick={() => tiraImagem(`cat:${c}`)} className="text-xs text-red-700 underline">Remover imagem</button>}
                  </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Secao>

      <Secao titulo="Feedbacks de clientes" aba="inicial" ordem={5}>
        <p className="text-xs text-zinc-500">“Quem já comprou e recebeu”: fotos e comentários que passam sozinhos na página inicial. Troque pelos da sua loja (use só feedbacks reais). Se apagar todos, a seção fica escondida.</p>
        <Interruptor ligado={e.vitrine.depoimentos.visivel} onChange={(v) => setE({ ...e, vitrine: { ...e.vitrine, depoimentos: { visivel: v } } })} rotulo={e.vitrine.depoimentos.visivel ? "Seção visível na loja" : "Seção escondida"} />
        <div className={`space-y-3 ${e.vitrine.depoimentos.visivel ? "" : "pointer-events-none opacity-40"}`}>
          {e.depoimentos.map((d, i) => (
            <div key={i} className="grid gap-3 rounded-xl border border-zinc-200 p-3 sm:grid-cols-[7rem_1fr]">
              <div className="space-y-2">
                <div className="aspect-square overflow-hidden rounded-lg bg-zinc-100">
                  {d.foto ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={d.foto} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-xs text-zinc-400">Sem foto</span>}
                </div>
                <label className="block cursor-pointer text-center rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">
                  {d.foto ? "Trocar foto" : "Enviar foto"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} className="hidden" onChange={(ev) => { subeFotoFeedback(i, ev.target.files?.[0]); ev.target.value = ""; }} />
                </label>
              </div>
              <div className="space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <input value={d.nome} onChange={(ev) => setE({ ...e, depoimentos: e.depoimentos.map((x, k) => (k === i ? { ...x, nome: ev.target.value } : x)) })} placeholder="Nome do cliente" maxLength={60} className={`${campo} !p-2.5 font-semibold`} />
                  <input value={d.cidade} onChange={(ev) => setE({ ...e, depoimentos: e.depoimentos.map((x, k) => (k === i ? { ...x, cidade: ev.target.value } : x)) })} placeholder="Cidade, UF" maxLength={60} className={`${campo} !p-2.5`} />
                </div>
                <textarea value={d.texto} onChange={(ev) => setE({ ...e, depoimentos: e.depoimentos.map((x, k) => (k === i ? { ...x, texto: ev.target.value } : x)) })} placeholder="O que o cliente disse" rows={3} maxLength={300} className={`${campo} !p-2.5 text-sm`} />
                <div className="flex flex-wrap gap-2">
                  <Acao tipo="subir" disabled={i === 0} onClick={() => { const f = [...e.depoimentos]; [f[i - 1], f[i]] = [f[i], f[i - 1]]; setE({ ...e, depoimentos: f }); }} />
                  <Acao tipo="descer" disabled={i === e.depoimentos.length - 1} onClick={() => { const f = [...e.depoimentos]; [f[i + 1], f[i]] = [f[i], f[i + 1]]; setE({ ...e, depoimentos: f }); }} />
                  <Acao tipo="remover" onClick={() => setE({ ...e, depoimentos: e.depoimentos.filter((_, k) => k !== i) })} />
                </div>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setE({ ...e, depoimentos: [...e.depoimentos, { nome: "", cidade: "", texto: "", foto: "" }] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">+ Adicionar feedback</button>
          </div>
        </div>
      </Secao>

      <Secao titulo="Como o cliente recebe" aba="inicial" ordem={6}>
        <p className="text-xs text-zinc-500">Marque o(s) tipo(s) de envio que a sua loja trabalha. Só os marcados aparecem na página inicial, na seção “Como você recebe”. Se não marcar nenhum, a seção fica escondida. Você pode editar o texto de cada um.</p>
        {TIPOS_RECEBE.map((t) => {
          const item = e.recebe.find((r) => r.tipo === t.tipo);
          return (
            <div key={t.tipo} className={`rounded-lg border p-3 ${item ? "border-[#0A5CFF] ring-2 ring-[#0A5CFF]/15" : "border-zinc-200"}`}>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
                <input
                  type="checkbox"
                  checked={!!item}
                  onChange={(ev) => setE({ ...e, recebe: ev.target.checked ? [...e.recebe, { tipo: t.tipo }] : e.recebe.filter((r) => r.tipo !== t.tipo) })}
                />
                {t.titulo}
              </label>
              {item && (
                <textarea
                  value={item.texto ?? t.texto}
                  onChange={(ev) => setE({ ...e, recebe: e.recebe.map((r) => (r.tipo === t.tipo ? { ...r, texto: ev.target.value } : r)) })}
                  rows={3}
                  maxLength={300}
                  className={`${campo} mt-2 text-sm`}
                />
              )}
            </div>
          );
        })}
      </Secao>

      <Secao titulo="Perguntas frequentes" aba="inicial" ordem={7}>
        <p className="text-xs text-zinc-500">Aparecem no final da página inicial. Troque as respostas pelas da sua loja (prazo, pagamento, troca...). Se apagar todas, a seção fica escondida.</p>
        {e.faq.map((q, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-zinc-200 p-3">
            <input value={q.p} onChange={(ev) => setE({ ...e, faq: e.faq.map((x, k) => (k === i ? { ...x, p: ev.target.value } : x)) })} placeholder="Pergunta" maxLength={120} className={`${campo} font-semibold`} />
            <textarea value={q.r} onChange={(ev) => setE({ ...e, faq: e.faq.map((x, k) => (k === i ? { ...x, r: ev.target.value } : x)) })} placeholder="Resposta" rows={3} maxLength={600} className={`${campo} text-sm`} />
            <div className="flex flex-wrap gap-2">
              <Acao tipo="subir" disabled={i === 0} onClick={() => { const f = [...e.faq]; [f[i - 1], f[i]] = [f[i], f[i - 1]]; setE({ ...e, faq: f }); }} />
              <Acao tipo="descer" disabled={i === e.faq.length - 1} onClick={() => { const f = [...e.faq]; [f[i + 1], f[i]] = [f[i], f[i + 1]]; setE({ ...e, faq: f }); }} />
              <Acao tipo="remover" onClick={() => setE({ ...e, faq: e.faq.filter((_, k) => k !== i) })} />
            </div>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setE({ ...e, faq: [...e.faq, { p: "", r: "" }] })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">+ Adicionar pergunta</button>
          <button type="button" onClick={() => setE({ ...e, faq: faqPadrao(!e.vitrine.mostrarWhats) })} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50">Usar perguntas sugeridas</button>
        </div>
      </Secao>

      <Secao titulo="Banners" aba="inicial" ordem={1}>
        <p className="text-xs text-zinc-500">Escolha o tamanho de cada banner abaixo: pequeno (dentro da largura do site) ou tela inteira (de ponta a ponta). Tamanho ideal no computador: 1920 × 720 px. Para o celular, o ideal é uma imagem mais alta (ex.: 1080 × 1080 px). Sem a versão mobile, o banner aparece inteiro no celular, sem cortar.</p>
        {e.banners.map((b, i) => {
          const pos = b.posicao ?? "topo";
          if (b.tipo === "texto") {
            const up = (campoB: Partial<Banner>) => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, ...campoB } : x)) });
            const botoes = b.botoes ?? [];
            const upBotao = (n: number, v: { texto?: string; link?: string }) => up({ botoes: Array.from({ length: Math.max(botoes.length, n + 1) }, (_, k) => (k === n ? { ...(botoes[k] ?? { texto: "" }), ...v } : botoes[k] ?? { texto: "" })) });
            return (
              <div key={"t" + i} className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">Texto {i + 1}</span>
                  <div className="flex gap-1.5">
                    <Acao tipo="subir" disabled={i === 0} onClick={() => move(i, -1)} />
                    <Acao tipo="descer" disabled={i === e.banners.length - 1} onClick={() => move(i, 1)} />
                    <Acao tipo="remover" onClick={() => setE({ ...e, banners: e.banners.filter((_, k) => k !== i) })} />
                  </div>
                </div>
                <BannerTexto b={b} />
                <input value={b.etiqueta ?? ""} onChange={(ev) => up({ etiqueta: ev.target.value })} placeholder="Etiqueta pequena (ex.: nome da loja)" className={`${campo} !p-2.5 text-sm`} />
                <input value={b.titulo ?? ""} onChange={(ev) => up({ titulo: ev.target.value })} placeholder="Título grande (ex.: Seu manto sagrado está aqui!)" className={`${campo} !p-2.5 text-sm`} />
                <textarea value={b.descricao ?? ""} onChange={(ev) => up({ descricao: ev.target.value })} rows={2} placeholder="Descrição" className={`${campo} !p-2.5 text-sm`} />
                {[0, 1].map((n) => (
                  <div key={n} className="grid gap-2 sm:grid-cols-2">
                    <input value={botoes[n]?.texto ?? ""} onChange={(ev) => upBotao(n, { texto: ev.target.value })} placeholder={`Botão ${n + 1} (texto)${n === 1 ? ", opcional" : ""}`} className={`${campo} !p-2.5 text-sm`} />
                    <input value={botoes[n]?.link ?? ""} onChange={(ev) => upBotao(n, { link: ev.target.value })} placeholder="Link, ex.: /catalogo/sua-loja?todas=1" className={`${campo} !p-2.5 text-sm`} />
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-3 text-xs font-semibold text-zinc-500">
                  <label className="flex items-center gap-2">Fundo <input type="color" value={b.fundo ?? "#0d0d0f"} onChange={(ev) => up({ fundo: ev.target.value })} className="h-9 w-14 cursor-pointer rounded border border-zinc-300" /></label>
                  <label className="flex items-center gap-2">Escrita <input type="color" value={b.corTexto ?? "#ffffff"} onChange={(ev) => up({ corTexto: ev.target.value })} className="h-9 w-14 cursor-pointer rounded border border-zinc-300" /></label>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-zinc-500">Onde aparece</p>
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
                    {([["topo", "Topo (carrossel)"], ["meio", "Meio da página"], ["fim", "Final da página"]] as const).map(([v, t]) => (
                      <button key={v} type="button" onClick={() => up({ posicao: v })} className={`rounded-lg px-2 py-2 transition ${pos === v ? "bg-white text-[#0A5CFF] shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>{t}</button>
                    ))}
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div key={b.url + i} className="space-y-3 rounded-2xl border border-zinc-200 bg-zinc-50/60 p-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">Banner {i + 1}</span>
                <div className="flex gap-1.5">
                  <Acao tipo="subir" disabled={i === 0} onClick={() => move(i, -1)} />
                  <Acao tipo="descer" disabled={i === e.banners.length - 1} onClick={() => move(i, 1)} />
                  <Acao tipo="remover" onClick={() => setE({ ...e, banners: e.banners.filter((_, k) => k !== i) })} />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-[1fr_11.5rem]">
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-zinc-500">Computador</p>
                  <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
                    <div className="flex items-center gap-1 border-b border-zinc-100 bg-zinc-50 px-2.5 py-1.5">
                      <span className="h-2 w-2 rounded-full bg-zinc-300" /><span className="h-2 w-2 rounded-full bg-zinc-300" /><span className="h-2 w-2 rounded-full bg-zinc-300" />
                    </div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={b.url} alt={`Banner ${i + 1}`} className="block aspect-[16/6] w-full object-cover" />
                  </div>
                </div>
                <div className="mx-auto w-full max-w-[11.5rem] md:mx-0">
                  <p className="mb-1.5 text-xs font-semibold text-zinc-500">Celular</p>
                  {b.mobile ? (
                    <div className="space-y-2">
                      <div className="overflow-hidden rounded-[1.35rem] border-[5px] border-zinc-800 bg-zinc-800 shadow-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={b.mobile} alt="" className="block max-h-72 w-full rounded-[0.8rem] bg-white object-contain" />
                      </div>
                      <Acao tipo="remover" rotulo="Tirar versão mobile" onClick={() => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, mobile: undefined } : x)) })} />
                    </div>
                  ) : (
                    <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-[1.35rem] border-2 border-dashed border-zinc-300 bg-white p-3 text-center text-xs font-semibold text-zinc-500 transition hover:border-[#0A5CFF] hover:text-[#0A5CFF]">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-blue-50 text-lg text-[#0A5CFF]">+</span>
                      Adicionar versão mobile
                      <span className="font-normal text-zinc-400">opcional</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} className="hidden" onChange={(ev) => { sobe("mobile", ev.target.files?.[0], i); ev.target.value = ""; }} />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-zinc-500">Onde aparece</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
                  {([["topo", "Topo (carrossel)"], ["meio", "Meio da página"], ["fim", "Final da página"]] as const).map(([v, t]) => (
                    <button key={v} type="button" onClick={() => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, posicao: v } : x)) })} className={`rounded-lg px-2 py-2 transition ${pos === v ? "bg-white text-[#0A5CFF] shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-semibold text-zinc-500">Tamanho do banner</p>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 p-1 text-xs font-semibold">
                  {([["contido", "Pequeno", "dentro do site, cantos arredondados"], ["tela_cheia", "Tela inteira", "de ponta a ponta"]] as const).map(([v, t, d]) => (
                    <button key={v} type="button" onClick={() => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, modo: v } : x)) })} className={`rounded-lg px-2 py-2 text-left transition ${(b.modo ?? e.banner_modo) === v ? "bg-white text-[#0A5CFF] shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>
                      <span className="block">{t}</span><span className="block text-[10px] font-normal opacity-70">{d}</span>
                    </button>
                  ))}
                </div>
              </div>

              <input value={b.link ?? ""} onChange={(ev) => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, link: ev.target.value } : x)) })} placeholder="Link ao clicar (opcional), ex.: /catalogo/sua-loja?categoria=Retrô" className={`${campo} !p-2.5 text-sm`} />
            </div>
          );
        })}
        <div className="flex flex-wrap gap-2">
          <label className="p-btn-primario inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
            + Adicionar banner (imagem)
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} className="hidden" onChange={(ev) => { sobe("banner", ev.target.files?.[0]); ev.target.value = ""; }} />
          </label>
          <button type="button" onClick={() => setE({ ...e, banners: [...e.banners, { url: "", tipo: "texto", posicao: "topo", etiqueta: "", titulo: "Seu título aqui", descricao: "", botoes: [{ texto: "Ver camisas", link: `/catalogo/${e.slug}?todas=1` }], fundo: "#0d0d0f", corTexto: "#ffffff" }] })} className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-800 shadow-sm hover:border-zinc-400">
            + Adicionar texto
          </button>
        </div>
        <p className="text-xs text-zinc-500">Topo: todos os banners marcados aqui viram um carrossel. Meio: cada banner é espalhado entre as fileiras da home. Final: aparecem antes das perguntas frequentes.</p>
      </Secao>

      <button style={{ order: 99 }} onClick={salva} disabled={ocupado || salvando} className="p-btn-primario flex w-full items-center justify-center gap-2 rounded-2xl p-4 text-base font-bold disabled:opacity-60">
        {salvando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {salvando ? "Salvando..." : "Salvar alterações"}
      </button>
      {msg && <p style={{ order: 100 }} className="text-sm text-zinc-600">{msg}</p>}
    </div>
    </AbaAtual.Provider>
  );
}
