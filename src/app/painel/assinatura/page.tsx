"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btn, card, Selo, Titulo } from "../ui";
import { PIX_CHAVE, PIX_CHAVE_FORMATADA, PIX_CIDADE, PIX_FAVORECIDO, PRECO_ANUAL, PRECO_MENSAL } from "../../_landing/config";
import { brl } from "@/lib/format";
import QRCode from "qrcode";
import { pixCopiaECola } from "@/lib/pix-br";
import { Comprovante } from "./Comprovante";
import { trackPlataforma } from "@/lib/pixel-plataforma";
import { compraJaContada } from "@/lib/pixel";

const hoje = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
const CHAVE_PUBLICA = process.env.NEXT_PUBLIC_MP_PLATAFORMA_PUBLIC_KEY ?? "";
type MpBrick = { unmount: () => void };
declare global {
  interface Window { MercadoPago?: new (chave: string, opts: { locale: string }) => { bricks: () => { create: (tipo: string, id: string, cfg: unknown) => Promise<MpBrick> } } }
}
const carregaSdk = () => new Promise<void>((ok, falha) => {
  if (window.MercadoPago) return ok();
  const s = document.createElement("script");
  s.src = "https://sdk.mercadopago.com/js/v2";
  s.onload = () => ok();
  s.onerror = () => falha(new Error("Não consegui carregar o pagamento por cartão."));
  document.head.appendChild(s);
});

/** Pix com QR Code (a tela confere sozinha até cair o pagamento) ou cartão, direto pelo Mercado Pago. */
type Cfg = { pix: boolean; pixAuto?: boolean; cartao: "syncpay" | "mp" | null; spChave: string | null };
function PagarAuto({ plano, valor, email, cartao, spChave, pixAuto, onPago }: { plano: "mensal" | "anual"; valor: number; email: string; cartao: "syncpay" | "mp" | null; spChave: string | null; pixAuto: boolean; onPago: () => void }) {
  const db = supabaseBrowser();
  const [aba, setAba] = useState<"pix" | "cartao">("pix");
  // Um Pix por plano: ao alternar entre mensal e anual o QR Code já gerado volta na hora, sem criar outra cobrança na Sync Pay.
  const [pixes, setPixes] = useState<Record<string, { plano: string; id: string; qr: string; qr_base64: string | null; expira_em: string | null }>>({});
  const pix = pixes[plano] ?? null;
  const setPix = useCallback((v: { plano: string; id: string; qr: string; qr_base64: string | null; expira_em: string | null } | null, pl?: string) => {
    setPixes((m) => { const n = { ...m }; if (v) n[v.plano] = v; else if (pl) delete n[pl]; return n; });
  }, []);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [pago, setPago] = useState(false);
  const brick = useRef<MpBrick | null>(null);
  const quadro = useRef<HTMLIFrameElement | null>(null);
  const [quadroKey, setQuadroKey] = useState(0);
  const [altQuadro, setAltQuadro] = useState(440);
  const [cobrando, setCobrando] = useState(false);
  const [cartaoId, setCartaoId] = useState("");
  const [subId, setSubId] = useState("");
  // Pix Automático: o lojista autoriza uma vez no banco e a renovação é sozinha.
  const [avulso, setAvulso] = useState(false);
  const [doc, setDoc] = useState("");
  const [paBruto, setPa] = useState<{ plano: string; id: string; qr: string; qr_base64: string | null } | null>(null);
  const pa = paBruto && paBruto.plano === plano ? paBruto : null;
  const modoAuto = pixAuto && !avulso;
  const [docVeio, setDocVeio] = useState(false);
  // Pré-preenche com o que o lojista já cadastrou: chave Pix de saque (se for CPF/CNPJ) ou CNPJ da empresa no rodapé da loja.
  useEffect(() => {
    if (!pixAuto) return;
    let vivo = true;
    (async () => {
      const { data: u } = await db.auth.getUser();
      if (!u.user) return;
      const sessao = (await db.auth.getSession()).data.session;
      const cad = sessao ? await fetch("/api/assinatura/pix-auto", { headers: { Authorization: `Bearer ${sessao.access_token}` }, cache: "no-store" }).then((x) => x.json()).catch(() => null) : null;
      const doCadastro = String(cad?.documento ?? "").replace(/\D/g, "");
      if (vivo && (doCadastro.length === 11 || doCadastro.length === 14)) { setDoc((atual) => atual || doCadastro); setDocVeio(true); return; }
      const { data } = await db.from("lojas").select("pix_saque,vitrine").eq("dono_id", u.user.id).maybeSingle();
      const l = data as { pix_saque?: string | null; vitrine?: { empresa?: { cnpj?: string } } | null } | null;
      const so = (x?: string | null) => (x ?? "").replace(/\D/g, "");
      const achado = [so(l?.pix_saque), so(l?.vitrine?.empresa?.cnpj)].find((d) => d.length === 11 || d.length === 14);
      if (vivo && achado) { setDoc((atual) => atual || achado); setDocVeio(true); }
    })().catch(() => {});
    return () => { vivo = false; };
  }, [db, pixAuto]);
  const cabecalho = useCallback(async () => ({ "Content-Type": "application/json", Authorization: `Bearer ${(await db.auth.getSession()).data.session!.access_token}` }), [db]);
  // onPago vem inline do pai e muda a cada render; guardar em ref evita remontar o formulário do cartão sem querer.
  const onPagoRef = useRef(onPago);
  useEffect(() => { onPagoRef.current = onPago; }, [onPago]);
  // Pixel do Catalogol: assinatura paga (Pix ou cartão aprovado). O id evita contar a mesma compra duas vezes.
  const compraRef = useRef({ plano, valor, id: "" });
  useEffect(() => { compraRef.current = { plano, valor, id: pix?.id || pa?.id || subId || cartaoId || "" }; }, [plano, valor, pix, pa, subId, cartaoId]);
  useEffect(() => {
    if (!pago) return;
    const c = compraRef.current;
    const id = c.id || `${email}:${new Date().toISOString().slice(0, 10)}`;
    if (compraJaContada(`assinatura:${id}`)) return;
    trackPlataforma("Purchase", { value: c.valor, currency: "BRL", content_name: `plano_${c.plano}`, content_type: "product" }, `assinatura:${id}`);
  }, [pago, email]);
  const concluir = useCallback(() => { setPago(true); setTimeout(() => onPagoRef.current(), 1800); }, []);
  const emailRef = useRef(email);
  useEffect(() => { emailRef.current = email; }, [email]);

  const gerar = useCallback(async () => {
    setErro(""); setOcupado(true);
    const r = await fetch("/api/assinatura/pix", { method: "POST", headers: await cabecalho(), body: JSON.stringify({ plano }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setErro(d.erro ?? "Não consegui gerar o Pix."); else setPix({ ...d, plano });
    setOcupado(false);
  }, [plano, cabecalho, setPix]);
  // O Pix já abre pronto, com QR Code e código para copiar (a maioria cola no app do banco).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (aba !== "pix" || modoAuto || pix || ocupado || erro || pago) return;
    // Espera um instante: quem fica alternando entre os planos não gera uma cobrança a cada clique.
    const t = setTimeout(gerar, 900);
    return () => clearTimeout(t);
  }, [aba, modoAuto, pix, ocupado, erro, pago, gerar]);


  const ativarAuto = useCallback(async () => {
    setErro(""); setOcupado(true); setPa(null);
    const r = await fetch("/api/assinatura/pix-auto", { method: "POST", headers: await cabecalho(), body: JSON.stringify({ plano, documento: doc }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setErro(d.erro ?? "Não consegui criar o Pix Automático."); else setPa({ ...d, plano });
    setOcupado(false);
  }, [plano, doc, cabecalho]);

  // Pix Automático: confere a cada 4 segundos até o banco confirmar a autorização e o primeiro pagamento.
  useEffect(() => {
    if (!pa || pago) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/assinatura/status?sa=${pa.id}`, { headers: await cabecalho(), cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved") concluir();
      if (r?.status === "cancelled") { setPa(null); setErro("A autorização foi cancelada. Gere um novo QR Code para tentar de novo."); }
    }, 4000);
    return () => clearInterval(t);
  }, [pa, pago, cabecalho, concluir]);

  // Confere o pagamento a cada 4 segundos enquanto o QR Code está aberto.
  useEffect(() => {
    if (!pix || pago) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/assinatura/status?id=${pix.id}`, { headers: await cabecalho(), cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved") concluir();
      if (r?.status === "cancelled" || r?.status === "expired") setPix(null, pix.plano);
    }, 4000);
    return () => clearInterval(t);
  }, [pix, pago, cabecalho, concluir]);

  // Formulário de cartão: os dados vão direto ao Mercado Pago, nunca ao nosso servidor.
  useEffect(() => {
    if (aba !== "cartao" || pago || cartao !== "mp") return;
    let vivo = true;
    (async () => {
      try {
        await carregaSdk();
        const mp = new window.MercadoPago!(CHAVE_PUBLICA, { locale: "pt-BR" });
        const b = await mp.bricks().create("cardPayment", "brick-assinatura", {
          initialization: { amount: valor, ...(emailRef.current ? { payer: { email: emailRef.current } } : {}) },
          customization: { visual: { hideFormTitle: true }, paymentMethods: { maxInstallments: 1 } },
          callbacks: {
            onReady: () => {},
            onError: () => setErro("Confira os dados do cartão e tente de novo."),
            onSubmit: (formData: unknown) => new Promise<void>((resolve, reject) => {
              setErro("");
              cabecalho().then((h) => fetch("/api/assinatura/cartao", { method: "POST", headers: h, body: JSON.stringify({ plano, formData }) }))
                .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
                .then(({ ok, d }) => {
                  if (!ok) throw new Error(d.erro ?? "Não consegui processar o cartão.");
                  if (d.status === "approved") { resolve(); return concluir(); }
                  if (d.sub && (d.status === "in_process" || d.status === "pending")) { resolve(); setErro("Cartão aprovado! Confirmando a primeira cobrança… não feche esta tela."); return setSubId(d.sub); }
                  if (d.status === "in_process" || d.status === "pending") { resolve(); return setErro("Pagamento em análise. Assim que o Mercado Pago aprovar, sua loja é liberada sozinha."); }
                  throw new Error(d.motivo ?? "O pagamento foi recusado.");
                })
                .catch((e) => { setErro(e instanceof Error ? e.message : "Falha no pagamento."); reject(); });
            }),
          },
        });
        if (!vivo) { try { b.unmount(); } catch {} return; }
        brick.current = b;
        setPronto(true);
      } catch (e) {
        if (vivo) setErro(e instanceof Error ? e.message : "Não consegui abrir o pagamento por cartão.");
      }
    })();
    return () => { vivo = false; try { brick.current?.unmount(); } catch {} brick.current = null; };
  }, [aba, plano, valor, pago, cabecalho, concluir, cartao]);

  // Cartão pela Sync Pay: o formulário (iframe deles) devolve só um token; quem cobra é o nosso servidor.
  useEffect(() => {
    if (aba !== "cartao" || pago || cartao !== "syncpay") return;
    async function aoMensagem(ev: MessageEvent) {
      if (ev.origin !== "https://app.syncpayments.com.br" || ev.source !== quadro.current?.contentWindow) return;
      const m = ev.data as { source?: string; type?: string; height?: number; token?: string; code?: string };
      if (m?.source !== "syncpay-embed") return;
      if (m.type === "resize" && m.height) setAltQuadro(Math.min(Math.max(Math.round(m.height), 300), 900));
      if (m.type === "error") setErro(m.code === "tokenize_failed" ? "Confira os dados do cartão e tente de novo." : "O pagamento por cartão não está disponível agora. Use o Pix.");
      if (m.type === "token" && m.token && !cobrando) {
        setErro(""); setCobrando(true);
        const r = await fetch("/api/assinatura/cartao-sp", { method: "POST", headers: await cabecalho(), body: JSON.stringify({ plano, token: m.token }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) { setErro(d.erro ?? "Não consegui processar o cartão."); setCobrando(false); return setQuadroKey((k) => k + 1); }
        if (d.status === "approved") return concluir();
        if (d.status === "cancelled" || d.status === "refunded") { setErro("O pagamento foi recusado. Confira os dados ou use outro cartão."); setCobrando(false); return setQuadroKey((k) => k + 1); }
        setCartaoId(d.id); // em análise: a tela confere sozinha
      }
    }
    window.addEventListener("message", aoMensagem);
    return () => window.removeEventListener("message", aoMensagem);
  }, [aba, pago, cartao, plano, cobrando, cabecalho, concluir]);

  useEffect(() => {
    if (!subId || pago) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/assinatura/status?sub=${subId}`, { headers: await cabecalho(), cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved") concluir();
      if (r?.status === "cancelled") { setSubId(""); setErro("A assinatura foi recusada. Tente outro cartão ou pague por Pix."); }
    }, 4000);
    return () => clearInterval(t);
  }, [subId, pago, cabecalho, concluir]);

  useEffect(() => {
    if (!cartaoId || pago) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/assinatura/status?id=${cartaoId}`, { headers: await cabecalho(), cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved") concluir();
      if (r?.status === "cancelled" || r?.status === "refunded") { setCartaoId(""); setCobrando(false); setErro("O pagamento foi recusado. Confira os dados ou use outro cartão."); setQuadroKey((k) => k + 1); }
    }, 4000);
    return () => clearInterval(t);
  }, [cartaoId, pago, cabecalho, concluir]);

  if (pago) return <div className="rounded-xl bg-emerald-50 p-5 text-center text-emerald-900"><p className="text-lg font-extrabold">Pagamento confirmado!</p><p className="text-sm">Sua loja está liberada. Já vamos te levar para o painel.</p></div>;

  return (
    <div className="space-y-4">
      {cartao && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 text-sm font-bold">
          {([["pix", "Pix"], ["cartao", "Cartão de crédito"]] as const).map(([k, t]) => (
            <button key={k} type="button" onClick={() => { setAba(k); setErro(""); }} className={`rounded-lg px-3 py-2.5 transition ${aba === k ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500 hover:text-zinc-800"}`}>{t}</button>
          ))}
        </div>
      )}
      {aba === "pix" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-extrabold text-zinc-900">{modoAuto ? "Pix Automático" : "Pagar com Pix"}</h3>
          </div>
          {modoAuto ? (
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 text-center text-sm">
              {!pa ? (
                <>
                  <p className="text-lg font-extrabold text-zinc-900">{brl(valor)} {plano === "anual" ? "por ano" : "por mês"}</p>
                  <p className="mt-1 text-zinc-600">Você autoriza <b>uma vez</b> no app do seu banco e a renovação acontece sozinha, sem cartão. O banco avisa antes de cada cobrança e você cancela quando quiser.</p>
                  <input value={doc} onChange={(e) => setDoc(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="Seu CPF ou CNPJ" className="mt-4 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-center text-sm outline-none focus:border-[#0A5CFF]" />
                  <button onClick={ativarAuto} disabled={ocupado || doc.replace(/\D/g, "").length < 11} className="p-btn-primario mt-3 w-full rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60">{ocupado ? "Gerando…" : "Ativar Pix Automático"}</button>
                  <p className="mt-3 text-xs text-zinc-500">{docVeio && doc ? "Preenchido com o CPF do seu cadastro, confira ou troque se precisar. " : ""}O banco exige o CPF ou CNPJ para a autorização.</p>
                  <button type="button" onClick={() => { setAvulso(true); setErro(""); }} className="mt-3 text-xs font-semibold text-[#0A5CFF] hover:underline">Prefiro pagar só este {plano === "anual" ? "ano" : "mês"}, sem renovação automática</button>
                </>
              ) : (
                <>
                  {pa.qr_base64 && <img src={`data:image/png;base64,${pa.qr_base64}`} alt="QR Code de autorização do Pix Automático" className="mx-auto h-52 w-52 rounded-xl border border-zinc-200 bg-white p-2" />}
                  <p className="mt-3 font-bold text-zinc-900">Abra o app do banco, escolha <b>Pix</b> e leia o QR Code para autorizar</p>
                  <button onClick={() => navigator.clipboard?.writeText(pa.qr).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500); })} className={`${btn} mt-2 w-full`}>{copiado ? "Código copiado!" : "Copiar código Pix"}</button>
                  <p className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-500"><span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />Aguardando a autorização… esta tela atualiza sozinha.</p>
                </>
              )}
            </div>
          ) : (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 text-center text-sm">
            {!pix ? (
              <>
                <p className="text-lg font-extrabold text-zinc-900">{brl(valor)}</p>
                <p className="mt-1 text-zinc-600">{plano === "anual" ? "Vale por 12 meses." : "Vale por 1 mês."} A liberação é automática, em segundos.</p>
                {erro ? <button onClick={gerar} disabled={ocupado} className="p-btn-primario mt-4 w-full rounded-xl px-5 py-3 text-sm font-bold disabled:opacity-60">Tentar de novo</button> : <p className="mt-4 text-sm font-semibold text-zinc-500">Gerando seu QR Code…</p>}
                <p className="mt-3 text-xs text-zinc-500">No Pix não há renovação automática: quando vencer, é só pagar de novo por aqui.</p>
              </>
            ) : (
              <>
                {pix.qr_base64 && <img src={`data:image/png;base64,${pix.qr_base64}`} alt="QR Code Pix" className="mx-auto h-52 w-52 rounded-xl border border-zinc-200 bg-white p-2" />}
                <p className="mt-3 font-bold text-zinc-900">{brl(valor)} · escaneie ou copie o código</p>
                <input readOnly value={pix.qr} onFocus={(e) => e.currentTarget.select()} aria-label="Pix copia e cola" className="mt-3 w-full truncate rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-center text-xs text-zinc-600 outline-none" />
                <button onClick={() => navigator.clipboard?.writeText(pix.qr).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500); })} className="p-btn-primario mt-2 w-full rounded-xl px-5 py-3 text-sm font-bold">{copiado ? "Código copiado!" : "Copiar código Pix"}</button>
                <p className="mt-3 flex items-center justify-center gap-2 text-xs text-zinc-500"><span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" />Aguardando o pagamento… esta tela atualiza sozinha. O QR Code vale por 30 minutos.</p>
              </>
            )}
            {pixAuto && !pix && <button type="button" onClick={() => { setAvulso(false); setErro(""); }} className="mt-3 text-xs font-semibold text-[#0A5CFF] hover:underline">← Voltar ao Pix Automático (renova sozinho)</button>}
          </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <h3 className="text-base font-extrabold text-zinc-900">Pagar com cartão de crédito</h3>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4">
            {cartao === "syncpay" ? (
              cobrando ? <p className="rounded-lg bg-zinc-50 px-3 py-4 text-center text-sm font-semibold text-zinc-700">Processando o pagamento… não feche esta tela.</p> : (
                <iframe key={quadroKey} ref={quadro} title="Pagamento por cartão" allow="payment" style={{ width: "100%", height: altQuadro, border: 0 }}
                  src={`https://app.syncpayments.com.br/embed/${spChave}?amount=${Math.round(valor * 100)}&parent_origin=${encodeURIComponent(window.location.origin)}`} />
              )
            ) : (<>
              {!pronto && !erro && <p className="py-6 text-center text-sm text-zinc-500">Carregando formulário seguro…</p>}
              <div id="brick-assinatura" />
            </>)}
          </div>
          <p className="rounded-xl bg-blue-50 px-3.5 py-3 text-[13px] leading-relaxed text-blue-900">Ao pagar, você ativa a <b>mensalidade</b> do Catalogol: {plano === "anual" ? "a cobrança é feita todo ano" : "a cobrança é feita automaticamente todo mês"} neste cartão, até você cancelar aqui no painel.</p>
        </div>
      )}
      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{erro}</p>}
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-zinc-400"><svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>Pagamento seguro. Os dados do cartão não passam pelo Catalogol.</p>
    </div>
  );
}

const fmt = (d: string) => d.split("-").reverse().join("/");

function PixEstatico({ valor, lojaId, onCopia }: { valor: number; lojaId: string; onCopia: (t: string, m: string) => void }) {
  const codigo = pixCopiaECola({ chave: PIX_CHAVE, valor, nome: PIX_FAVORECIDO, cidade: PIX_CIDADE, txid: "CAT" + lojaId.replace(/-/g, "").slice(0, 20) });
  const [qr, setQr] = useState("");
  const [verCodigo, setVerCodigo] = useState(false);
  useEffect(() => { QRCode.toDataURL(codigo, { margin: 1, width: 360 }).then(setQr).catch(() => setQr("")); }, [codigo]);
  return (
    <div className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5">
      <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
        {qr ? <img src={qr} alt="QR Code Pix" className="h-48 w-48 shrink-0 rounded-2xl border border-zinc-200 bg-white p-2.5 shadow-sm" /> : <div className="h-48 w-48 shrink-0 animate-pulse rounded-2xl bg-zinc-200" />}
        <div className="min-w-0 flex-1 text-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-zinc-500">Valor a pagar</p>
          <p className="text-3xl font-extrabold tracking-tight text-zinc-900">{brl(valor)}</p>
          <p className="mt-2 text-zinc-600">Abra o app do seu banco, escolha <b>Pix</b> e leia o QR Code. O valor já vem preenchido.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => onCopia(codigo, "Pix copia e cola copiado!")} className="p-btn-primario rounded-xl px-4 py-2.5 text-sm font-semibold">Copiar Pix copia e cola</button>
            <button onClick={() => onCopia(PIX_CHAVE, "Chave Pix copiada!")} className={btn}>Copiar só a chave</button>
          </div>
          <button type="button" onClick={() => setVerCodigo((v) => !v)} className="mt-3 text-xs font-semibold text-[#0A5CFF] hover:underline">{verCodigo ? "Esconder o código" : "Ver o código Pix copia e cola"}</button>
          {verCodigo && <div className="mt-2 break-all rounded-lg border border-zinc-200 bg-white p-2.5 text-[11px] text-zinc-500 select-all">{codigo}</div>}
          <p className="mt-3 text-xs text-zinc-500">Favorecido: <b className="text-zinc-800">{PIX_FAVORECIDO}</b> · Chave aleatória: <span className="font-mono">{PIX_CHAVE_FORMATADA}</span></p>
        </div>
      </div>
    </div>
  );
}

function Passo({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2.5">
        <span className="grid h-7 w-7 place-items-center rounded-full bg-zinc-900 text-sm font-extrabold text-white">{n}</span>
        <h3 className="text-base font-extrabold text-zinc-900">{titulo}</h3>
      </div>
      {children}
    </div>
  );
}

export default function Assinatura() {
  const { loja } = useLoja();
  const [email, setEmail] = useState("");
  useEffect(() => { supabaseBrowser().auth.getUser().then(({ data }: { data: { user: { email?: string } | null } }) => setEmail(data.user?.email ?? "")); }, []);
  const [, setMsg] = useMsg();
  const [cfg, setCfg] = useState<Cfg | null>(null);
  useEffect(() => { fetch("/api/assinatura/config", { cache: "no-store" }).then((r) => r.json()).then(setCfg).catch(() => setCfg({ pix: false, cartao: null, spChave: null })); }, []);
  const [auto, setAuto] = useState<{ ativa: boolean; plano?: string; tipo?: string } | null>(null);
  const [cancelando, setCancelando] = useState(false);
  const cab = useCallback(async () => ({ "Content-Type": "application/json", Authorization: `Bearer ${(await supabaseBrowser().auth.getSession()).data.session!.access_token}` }), []);
  useEffect(() => { cab().then((h) => fetch("/api/assinatura/recorrente", { headers: h, cache: "no-store" })).then((r) => r.json()).then(setAuto).catch(() => setAuto({ ativa: false })); }, [cab]);
  const cancelaAuto = async () => {
    if (!window.confirm("Cancelar a renovação automática? Sua loja continua ativa até o fim do período já pago.")) return;
    setCancelando(true);
    const r = await fetch("/api/assinatura/recorrente", { method: "DELETE", headers: await cab() });
    const d = await r.json().catch(() => ({}));
    setCancelando(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui cancelar agora.");
    setAuto({ ativa: false });
    setMsg("Renovação automática cancelada.");
  };
  const [plano, setPlano] = useState<"mensal" | "anual">(loja.plano === "anual" ? "anual" : "mensal");
  const h = hoje();
  const pendente = !loja.ativa;
  const novo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("novo") === "1";
  const venc = loja.pago_ate;
  const emDia = !!venc && venc >= h;
  const dias = venc ? Math.round((new Date(`${venc}T12:00:00Z`).getTime() - new Date(`${h}T12:00:00Z`).getTime()) / 86400000) : null;
  const valor = plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL;
  // Plano em dia: não gera Pix nem mostra o pagamento até o lojista pedir para renovar (evita cobrança pendente à toa a cada visita).
  const [querRenovar, setQuerRenovar] = useState(false);
  const mostraPagamento = pendente || !emDia || querRenovar;
  const checkoutEnviado = useRef(false);
  useEffect(() => {
    if (!pendente || checkoutEnviado.current) return;
    checkoutEnviado.current = true;
    trackPlataforma("InitiateCheckout", { value: valor, currency: "BRL", content_name: `plano_${plano}` });
  }, [pendente, plano, valor]);
  const copia = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => setMsg(m));

  const economia = Math.round((1 - PRECO_ANUAL / (PRECO_MENSAL * 12)) * 100);
  const inclui = ["Sua loja online no endereço seunome.catalogol.com", "Painel de produtos, pedidos, cupons e frete", "Pagamento por Pix e cartão na sua loja", "Suporte direto com a equipe do Catalogol"];

  return (
    <div className="max-w-5xl space-y-5">
      <Titulo sub={pendente ? "Falta só o pagamento para liberar a sua loja." : "Escolha o plano e pague com cartão ou Pix. A renovação é registrada na hora."}>{pendente ? "Pagamento pendente" : "Minha assinatura"}</Titulo>

      {pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">{novo ? "Conta criada! Agora é só pagar para liberar o acesso." : loja.pago_ate ? "Sua loja está desativada. Pague para reativar." : "Sua loja ainda não foi liberada."}</p>
          <p className="mt-1">{cfg?.pix ? "Pague abaixo com cartão ou Pix. A liberação é automática." : "Faça o Pix abaixo e envie o comprovante na própria página. Assim que confirmarmos, o painel e a sua loja são liberados."}</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_1.05fr] lg:items-start">
        <div className="contents lg:block lg:space-y-5">
          <div className={`${card} order-1 space-y-2 ${pendente && !venc ? "hidden lg:block" : ""}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-zinc-800">Situação:</span>
              {!venc ? <Selo cor="cinza">Sem pagamento registrado</Selo> : emDia ? <Selo cor={dias! <= 5 ? "amarelo" : "verde"}>{dias === 0 ? "Vence hoje" : dias! <= 5 ? `Vence em ${dias} dia(s)` : "Em dia"}</Selo> : <Selo cor="vermelho">Vencida</Selo>}
            </div>
            {venc && <p className="text-sm text-zinc-600">{emDia ? "Seu plano vale até" : "Seu plano venceu em"} <b>{fmt(venc)}</b> (plano {loja.plano}).</p>}
            {auto?.ativa && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900">
                <span><b>Renovação automática ativa</b> {auto.tipo === "pix" ? "no Pix Automático" : "no cartão"} ({auto.plano}). A cobrança acontece sozinha na data certa.</span>
                <button onClick={cancelaAuto} disabled={cancelando} className="text-xs font-bold text-red-700 underline disabled:opacity-50">{cancelando ? "Cancelando…" : "Cancelar renovação"}</button>
              </div>
            )}
          </div>

          <div className={`${card} order-2 space-y-3`}>
            <h2 className="text-sm font-extrabold text-zinc-900">Escolha seu plano</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["mensal", "anual"] as const).map((p) => {
                const sel = plano === p;
                return (
                  <button key={p} type="button" onClick={() => setPlano(p)} aria-pressed={sel} className={`relative rounded-xl border-2 px-3 py-2.5 text-left transition ${sel ? "border-[#0A5CFF] bg-blue-50/60" : "border-zinc-200 hover:border-zinc-300"}`}>
                    <span className="flex items-center justify-between gap-1">
                      <span className="text-sm font-extrabold capitalize text-zinc-900">{p}</span>
                      {p === "anual" && <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">-{economia}%</span>}
                    </span>
                    <span className="mt-0.5 block text-lg font-extrabold leading-tight text-zinc-900">{brl(p === "anual" ? PRECO_ANUAL : PRECO_MENSAL)}</span>
                    <span className="block text-[11px] leading-tight text-zinc-500">{p === "anual" ? `por ano · ${brl(PRECO_ANUAL / 12)}/mês` : "por mês"}</span>
                  </button>
                );
              })}
            </div>
            <div className="hidden border-t border-zinc-100 pt-4 lg:block">
              <p className="mb-2.5 text-sm font-bold text-zinc-800">O que está incluído</p>
              <ul className="space-y-2">
                {inclui.map((t) => (
                  <li key={t} className="flex items-start gap-2.5 text-sm text-zinc-600">
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m5 12 5 5 9-10" /></svg>{t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className={`${card} order-3 space-y-5 lg:order-none lg:sticky lg:top-6`}>
          <div className="flex items-end justify-between gap-3 border-b border-zinc-100 pb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Total</p>
              <p className="text-3xl font-extrabold tracking-tight text-zinc-900">{brl(valor)}<span className="ml-1 text-sm font-semibold text-zinc-500">/ {plano === "anual" ? "ano" : "mês"}</span></p>
            </div>
            <p className="max-w-[10rem] text-right text-xs text-zinc-500">Plano {plano}. Cancele quando quiser, direto no painel.</p>
          </div>
          {!mostraPagamento ? (
            <div className="rounded-2xl bg-emerald-50 p-4 text-center text-sm text-emerald-900">
              <p className="font-extrabold">Seu plano está em dia{venc ? ` até ${fmt(venc)}` : ""}.</p>
              <p className="mt-1">Não precisa pagar nada agora. Se quiser adiantar e renovar por mais tempo, é só clicar abaixo.</p>
              <button type="button" onClick={() => setQuerRenovar(true)} className="p-btn-primario mt-3 w-full rounded-xl px-5 py-3 text-sm font-bold">Renovar mais dias</button>
            </div>
          ) : cfg === null ? <p className="text-sm text-zinc-500">Carregando…</p> : cfg.pix ? <PagarAuto plano={plano} valor={valor} email={email} cartao={cfg.cartao} spChave={cfg.spChave} pixAuto={false} onPago={() => window.location.assign("/painel")} /> : (
            <div className="space-y-6">
              <Passo n={1} titulo="Faça o Pix"><PixEstatico valor={valor} lojaId={loja.id} onCopia={copia} /></Passo>
              <Passo n={2} titulo="Envie o comprovante"><Comprovante lojaId={loja.id} plano={plano} valor={valor} /></Passo>
              <p className="rounded-xl bg-zinc-50 px-4 py-3 text-xs text-zinc-500"><b className="text-zinc-700">Passo 3:</b> a equipe confere o pagamento, atualiza o seu vencimento e libera a loja. Você recebe tudo aqui no painel.</p>
            </div>
          )}
        </div>

        <div className={`${card} order-4 lg:hidden`}>
          <p className="mb-2.5 text-sm font-bold text-zinc-800">O que está incluído</p>
          <ul className="space-y-2">
            {inclui.map((t) => (
              <li key={t} className="flex items-start gap-2.5 text-sm text-zinc-600">
                <svg className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="m5 12 5 5 9-10" /></svg>{t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
