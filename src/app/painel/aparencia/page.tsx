"use client";
import { useMsg } from "../Aviso";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { enviaImagem } from "@/lib/imagem";
import { publicaAgora } from "@/lib/revalida";
import type { Banner } from "@/lib/loja";
import { Acao } from "../ui";
import { FAQ_PADRAO, TIPOS_RECEBE, type ItemRecebe, type PerguntaFaq } from "@/lib/padroes";

type Estado = { id: string; slug: string; nome: string; logo_url: string | null; aviso: string; cor_principal: string; cor_secundaria: string; banners: Banner[]; banner_modo: "contido" | "tela_cheia"; header_cor: string; recebe: ItemRecebe[]; faq: PerguntaFaq[] };

export default function Aparencia() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [e, setE] = useState<Estado | null>(null);
  const [msg, setMsg] = useMsg();
  const [salvando, setSalvando] = useState(false);
  const [ocupado, setOcupado] = useState(false);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data } = await db.from("lojas").select("id,slug,nome,logo_url,aviso,cor_principal,cor_secundaria,banners,banner_modo,header_cor,recebe,faq").eq("dono_id", sessao.session.user.id).maybeSingle();
    if (!data) return router.replace("/painel");
    setE({ ...data, aviso: data.aviso ?? "", banners: Array.isArray(data.banners) ? data.banners : [], banner_modo: data.banner_modo ?? "contido", header_cor: data.header_cor ?? "#111111", recebe: Array.isArray(data.recebe) ? data.recebe : [], faq: Array.isArray(data.faq) ? data.faq : FAQ_PADRAO } as Estado);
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
      else setE({ ...e, banners: [...e.banners, { url, posicao: "topo" }] });
      setMsg("Imagem enviada. Clique em Salvar para publicar.");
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
        banners: e.banners.map((b) => ({ url: b.url, ...(b.mobile ? { mobile: b.mobile } : {}), ...(b.link?.trim() ? { link: b.link.trim() } : {}), posicao: b.posicao ?? "topo" })),
      })
      .eq("id", e.id);
    if (!error) await publicaAgora();
    setSalvando(false);
    setMsg(error ? error.message : "Salvo! Já está visível no seu catálogo.");
  }

  if (!e) return <main className="p-6">Carregando...</main>;
  const frases = e.aviso === "" ? [] : e.aviso.split("\n");
  const move = (i: number, d: number) => {
    const b = [...e.banners];
    const j = i + d;
    if (j < 0 || j >= b.length) return;
    [b[i], b[j]] = [b[j], b[i]];
    setE({ ...e, banners: b });
  };
  const campo = "w-full rounded-lg border border-zinc-300 bg-transparent p-3";

  return (
    <div className="max-w-2xl space-y-5">
      <div className="mb-1">
        <h1 className="text-2xl font-extrabold tracking-tight">Aparência do catálogo</h1>
        <p className="mt-1 text-sm text-zinc-500">Logo, cores, banners e textos da sua loja.</p>
      </div>

      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Logotipo</h2>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-20 w-32 shrink-0 items-center justify-center rounded bg-white p-2">
            {e.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.logo_url} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-zinc-500">Sem logo</span>}
          </div>
          <div className="min-w-0 flex-1 space-y-2 text-sm">
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} onChange={(ev) => sobe("logo", ev.target.files?.[0])} />
            {e.logo_url && <Acao tipo="remover" rotulo="Remover logo" onClick={() => setE({ ...e, logo_url: null })} />}
            <p className="text-zinc-500">PNG com fundo transparente fica melhor.</p>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Cores</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <label>Cor principal (botões, preços, destaques)
            <input type="color" value={e.cor_principal} onChange={(ev) => setE({ ...e, cor_principal: ev.target.value })} className="mt-1 block h-12 w-full rounded" />
          </label>
          <label>Cor da faixa de avisos
            <input type="color" value={e.cor_secundaria} onChange={(ev) => setE({ ...e, cor_secundaria: ev.target.value })} className="mt-1 block h-12 w-full rounded" />
          </label>
        </div>
        <div className="space-y-2 text-sm">
          <p className="font-medium">Cor do cabeçalho (onde ficam a logo e o menu)</p>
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
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Barra rotativa no topo</h2>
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
        <button type="button" onClick={() => setE({ ...e, aviso: frases.length ? e.aviso + "\n" : " " })} className="rounded border border-zinc-300 px-3 py-2 text-sm font-semibold">+ Adicionar frase</button>
      </section>


      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Como o cliente recebe</h2>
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
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Perguntas frequentes</h2>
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
          <button type="button" onClick={() => setE({ ...e, faq: [...e.faq, { p: "", r: "" }] })} className="rounded border border-zinc-300 px-3 py-2 text-sm font-semibold">+ Adicionar pergunta</button>
          <button type="button" onClick={() => setE({ ...e, faq: FAQ_PADRAO })} className="rounded border border-zinc-300 px-3 py-2 text-sm text-zinc-600">Usar perguntas sugeridas</button>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-base font-bold">Banners</h2>
        <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          {([
            ["contido", "Pequeno", "Dentro da largura do site, com cantos arredondados."],
            ["tela_cheia", "Tela inteira", "Cobre a largura toda da tela, de ponta a ponta."],
          ] as const).map(([v, t, d]) => (
            <label key={v} className={`cursor-pointer rounded-lg border p-3 ${e.banner_modo === v ? "border-[#0A5CFF] bg-blue-50/60 ring-2 ring-[#0A5CFF]/15" : "border-zinc-200"}`}>
              <input type="radio" name="banner_modo" checked={e.banner_modo === v} onChange={() => setE({ ...e, banner_modo: v })} className="mr-2" />
              <b>{t}</b>
              <span className="mt-1 block text-xs text-zinc-500">{d}</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-zinc-500">Tamanho ideal no computador: 1920 × 720 px. Para o celular, o ideal é uma imagem mais alta (ex.: 1080 × 1080 px). Sem a versão mobile, o banner aparece inteiro no celular, sem cortar.</p>
        {e.banners.map((b, i) => {
          const pos = b.posicao ?? "topo";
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

              <input value={b.link ?? ""} onChange={(ev) => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, link: ev.target.value } : x)) })} placeholder="Link ao clicar (opcional), ex.: /catalogo/sua-loja?categoria=Retrô" className={`${campo} !p-2.5 text-sm`} />
            </div>
          );
        })}
        <label className="p-btn-primario inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold">
          + Adicionar banner
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} className="hidden" onChange={(ev) => { sobe("banner", ev.target.files?.[0]); ev.target.value = ""; }} />
        </label>
        <p className="text-xs text-zinc-500">Topo: todos os banners marcados aqui viram um carrossel. Meio: cada banner é espalhado entre as fileiras da home. Final: aparecem antes das perguntas frequentes.</p>
      </section>

      <button onClick={salva} disabled={ocupado || salvando} className="p-btn-primario flex w-full items-center justify-center gap-2 rounded-2xl p-4 text-base font-bold disabled:opacity-60">
        {salvando && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
        {salvando ? "Salvando..." : "Salvar alterações"}
      </button>
      {msg && <p className="text-sm text-zinc-600">{msg}</p>}
    </div>
  );
}
