"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btn, card, Selo, Titulo } from "../ui";
import { PIX_CHAVE, PIX_CHAVE_FORMATADA, PIX_CIDADE, PIX_FAVORECIDO, PRECO_ANUAL, PRECO_MENSAL } from "../../_landing/config";
import { brl } from "@/lib/format";
import QRCode from "qrcode";
import { pixCopiaECola } from "@/lib/pix-br";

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
function PagarAuto({ plano, valor, email, onPago }: { plano: "mensal" | "anual"; valor: number; email: string; onPago: () => void }) {
  const db = supabaseBrowser();
  const [aba, setAba] = useState<"pix" | "cartao">("pix");
  const [pixBruto, setPix] = useState<{ plano: string; id: string; qr: string; qr_base64: string | null; expira_em: string | null } | null>(null);
  const pix = pixBruto && pixBruto.plano === plano ? pixBruto : null; // trocou de plano: o QR Code antigo some
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [pago, setPago] = useState(false);
  const brick = useRef<MpBrick | null>(null);
  const cabecalho = useCallback(async () => ({ "Content-Type": "application/json", Authorization: `Bearer ${(await db.auth.getSession()).data.session!.access_token}` }), [db]);
  const concluir = useCallback(() => { setPago(true); setTimeout(onPago, 1800); }, [onPago]);

  const gerar = useCallback(async () => {
    setErro(""); setOcupado(true); setPix(null);
    const r = await fetch("/api/assinatura/pix", { method: "POST", headers: await cabecalho(), body: JSON.stringify({ plano }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setErro(d.erro ?? "Não consegui gerar o Pix."); else setPix({ ...d, plano });
    setOcupado(false);
  }, [plano, cabecalho]);


  // Confere o pagamento a cada 4 segundos enquanto o QR Code está aberto.
  useEffect(() => {
    if (!pix || pago) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/assinatura/status?id=${pix.id}`, { headers: await cabecalho(), cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved") concluir();
      if (r?.status === "cancelled" || r?.status === "expired") setPix(null);
    }, 4000);
    return () => clearInterval(t);
  }, [pix, pago, cabecalho, concluir]);

  // Formulário de cartão: os dados vão direto ao Mercado Pago, nunca ao nosso servidor.
  useEffect(() => {
    if (aba !== "cartao" || pago) return;
    let vivo = true;
    (async () => {
      try {
        await carregaSdk();
        const mp = new window.MercadoPago!(CHAVE_PUBLICA, { locale: "pt-BR" });
        const b = await mp.bricks().create("cardPayment", "brick-assinatura", {
          initialization: { amount: valor, ...(email ? { payer: { email } } : {}) },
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
                  if (d.status === "in_process" || d.status === "pending") { resolve(); return setErro("Pagamento em análise. Assim que o Mercado Pago aprovar, sua loja é liberada sozinha."); }
                  throw new Error(d.motivo ?? "O pagamento foi recusado.");
                })
                .catch((e) => { setErro(e instanceof Error ? e.message : "Falha no pagamento."); reject(); });
            }),
          },
        });
        if (!vivo) return b.unmount();
        brick.current = b;
        setPronto(true);
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não consegui abrir o pagamento por cartão.");
      }
    })();
    return () => { vivo = false; brick.current?.unmount(); brick.current = null; };
  }, [aba, plano, valor, email, pago, cabecalho, concluir]);

  if (pago) return <div className="rounded-xl bg-emerald-50 p-5 text-center text-emerald-900"><p className="text-lg font-extrabold">Pagamento confirmado!</p><p className="text-sm">Sua loja está liberada. Já vamos te levar para o painel.</p></div>;

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {(["pix", "cartao"] as const).map((a) => (
          <button key={a} onClick={() => setAba(a)} className={`flex-1 rounded-xl border-2 px-4 py-2.5 text-sm font-bold transition ${aba === a ? "border-zinc-900 bg-zinc-50" : "border-zinc-200 text-zinc-500"}`}>{a === "pix" ? "Pix (QR Code)" : "Cartão de crédito"}</button>
        ))}
      </div>
      {aba === "pix" ? (
        <div className="rounded-xl bg-zinc-50 p-4 text-center text-sm">
          {!pix ? (
            <>
              <p className="font-bold text-zinc-900">Pague {brl(valor)} por Pix</p>
              <p className="mt-1 text-zinc-600">A liberação é automática, em segundos.</p>
              <button onClick={gerar} disabled={ocupado} className="p-btn-primario mt-3 rounded-xl px-5 py-2.5 text-sm font-semibold disabled:opacity-60">{ocupado ? "Gerando…" : "Gerar QR Code Pix"}</button>
            </>
          ) : (
            <>
              {pix.qr_base64 && <img src={`data:image/png;base64,${pix.qr_base64}`} alt="QR Code Pix" className="mx-auto h-52 w-52" />}
              <p className="mt-2 font-bold text-zinc-900">{brl(valor)} · escaneie ou copie o código</p>
              <button onClick={() => navigator.clipboard?.writeText(pix.qr).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 2500); })} className={`${btn} mt-2`}>{copiado ? "Código copiado!" : "Copiar código Pix"}</button>
              <p className="mt-3 text-xs text-zinc-500">Aguardando o pagamento… esta tela atualiza sozinha. O QR Code vale por 30 minutos.</p>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-xl bg-zinc-50 p-4">
          <p className="mb-2 text-sm font-bold text-zinc-900">Cartão de crédito · {brl(valor)} à vista</p>
          {!pronto && !erro && <p className="text-sm text-zinc-500">Carregando formulário seguro…</p>}
          <div id="brick-assinatura" />
        </div>
      )}
      {erro && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{erro}</p>}
      <p className="text-center text-xs text-zinc-400">Pagamento processado pelo Mercado Pago. Os dados do cartão não passam pelo Catalogol.</p>
    </div>
  );
}

const fmt = (d: string) => d.split("-").reverse().join("/");

function PixEstatico({ valor, lojaId, onCopia }: { valor: number; lojaId: string; onCopia: (t: string, m: string) => void }) {
  const codigo = pixCopiaECola({ chave: PIX_CHAVE, valor, nome: PIX_FAVORECIDO, cidade: PIX_CIDADE, txid: "CAT" + lojaId.replace(/-/g, "").slice(0, 20) });
  const [qr, setQr] = useState("");
  useEffect(() => { QRCode.toDataURL(codigo, { margin: 1, width: 300 }).then(setQr).catch(() => setQr("")); }, [codigo]);
  return (
    <div className="rounded-xl bg-zinc-50 p-4 text-sm">
      <p className="font-bold text-zinc-900">Pague {brl(valor)} por Pix</p>
      {qr && <img src={qr} alt="QR Code Pix" className="mx-auto mt-3 h-52 w-52 rounded-xl border border-zinc-200 bg-white p-2" />}
      <p className="mt-3 text-center text-xs text-zinc-500">Abra o app do seu banco, escolha Pix e leia o QR Code, ou use o Pix copia e cola abaixo. O valor já vem preenchido.</p>
      <div className="mt-2 break-all rounded-lg bg-white p-2.5 text-[11px] text-zinc-500 select-all">{codigo}</div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button onClick={() => onCopia(codigo, "Pix copia e cola copiado!")} className={btn}>Copiar Pix copia e cola</button>
        <button onClick={() => onCopia(PIX_CHAVE, "Chave Pix copiada!")} className={btn}>Copiar só a chave</button>
      </div>
      <p className="mt-3 text-xs text-zinc-500">Favorecido: <b className="text-zinc-800">{PIX_FAVORECIDO}</b> · Chave aleatória: <span className="font-mono">{PIX_CHAVE_FORMATADA}</span></p>
    </div>
  );
}

export default function Assinatura() {
  const { loja } = useLoja();
  const [email, setEmail] = useState("");
  useEffect(() => { supabaseBrowser().auth.getUser().then(({ data }: { data: { user: { email?: string } | null } }) => setEmail(data.user?.email ?? "")); }, []);
  const [, setMsg] = useMsg();
  const [plano, setPlano] = useState<"mensal" | "anual">(loja.plano === "anual" ? "anual" : "mensal");
  const h = hoje();
  const pendente = !loja.ativa;
  const novo = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("novo") === "1";
  const venc = loja.pago_ate;
  const emDia = !!venc && venc >= h;
  const dias = venc ? Math.round((new Date(`${venc}T12:00:00Z`).getTime() - new Date(`${h}T12:00:00Z`).getTime()) / 86400000) : null;
  const valor = plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL;
  const copia = (t: string, m: string) => navigator.clipboard?.writeText(t).then(() => setMsg(m));

  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub={pendente ? "Falta só o pagamento para liberar a sua loja." : "Pague por Pix ou cartão e o seu plano é renovado na hora."}>{pendente ? "Pagamento pendente" : "Minha assinatura"}</Titulo>

      {pendente && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-bold">{novo ? "Conta criada! Agora é só pagar para liberar o acesso." : loja.pago_ate ? "Sua loja está desativada. Pague para reativar." : "Sua loja ainda não foi liberada."}</p>
          <p className="mt-1">{CHAVE_PUBLICA ? "Pague abaixo por Pix ou cartão. A liberação é automática." : "Faça o Pix abaixo e envie o comprovante pelo Suporte. Assim que confirmarmos, o painel e a sua loja são liberados."}</p>
        </div>
      )}

      <div className={`${card} space-y-2`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-zinc-800">Situação:</span>
          {!venc ? <Selo cor="cinza">Sem pagamento registrado</Selo> : emDia ? <Selo cor={dias! <= 5 ? "amarelo" : "verde"}>{dias === 0 ? "Vence hoje" : dias! <= 5 ? `Vence em ${dias} dia(s)` : "Em dia"}</Selo> : <Selo cor="vermelho">Vencida</Selo>}
        </div>
        {venc && <p className="text-sm text-zinc-600">{emDia ? "Seu plano vale até" : "Seu plano venceu em"} <b>{fmt(venc)}</b> (plano {loja.plano}).</p>}
      </div>

      <div className={`${card} space-y-4`}>
        <div className="flex gap-2">
          {(["mensal", "anual"] as const).map((p) => (
            <button key={p} onClick={() => setPlano(p)} className={`flex-1 rounded-xl border-2 px-4 py-3 text-left transition ${plano === p ? "border-zinc-900 bg-zinc-50" : "border-zinc-200"}`}>
              <span className="block text-sm font-extrabold capitalize text-zinc-900">Plano {p}</span>
              <span className="block text-lg font-extrabold text-zinc-900">{brl(p === "anual" ? PRECO_ANUAL : PRECO_MENSAL)}<span className="text-xs font-semibold text-zinc-500"> / {p === "anual" ? "ano" : "mês"}</span></span>
              {p === "anual" && <span className="block text-xs font-semibold text-emerald-700">Equivale a {brl(PRECO_ANUAL / 12)} por mês</span>}
            </button>
          ))}
        </div>

        {CHAVE_PUBLICA ? <PagarAuto plano={plano} valor={valor} email={email} onPago={() => window.location.assign("/painel")} /> : (
          <>
            <PixEstatico valor={valor} lojaId={loja.id} onCopia={copia} />
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-700">
              <li>Faça o Pix pelo QR Code ou pelo copia e cola acima (o valor do plano já vem preenchido).</li>
              <li>Abra um chamado em <Link href="/painel/suporte" className="font-bold underline">Suporte</Link> com o motivo “Pagamento e plano” e anexe o comprovante. Informe o nome da sua loja (<b>{loja.nome}</b>).</li>
              <li>Assim que o pagamento for conferido, o seu vencimento é atualizado aqui no painel.</li>
            </ol>
            <Link href="/painel/suporte" className="p-btn-primario inline-block rounded-xl px-4 py-2.5 text-sm font-semibold">Enviar comprovante</Link>
          </>
        )}
      </div>
    </div>
  );
}
