"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { rastreia, compraJaContada } from "@/lib/pixel";
import { useCallback, useEffect, useRef, useState } from "react";
import { brl } from "@/lib/format";
import ErroWhats from "../_c/ErroWhats";

type Aba = "pix" | "cartao";
type PixDados = { status: string; qr: string | null; qr_base64: string | null; expira_em: string | null };
type MpBrick = { unmount: () => void };
type MpSdk = { bricks: () => { create: (tipo: string, id: string, cfg: unknown) => Promise<MpBrick> } };
declare global {
  interface Window { MercadoPago?: new (chave: string, opts: { locale: string }) => MpSdk }
}

const carregaSdk = () =>
  new Promise<void>((ok, falha) => {
    if (window.MercadoPago) return ok();
    const s = document.createElement("script");
    s.src = "https://sdk.mercadopago.com/js/v2";
    s.onload = () => ok();
    s.onerror = () => falha(new Error("Não consegui carregar o pagamento por cartão."));
    document.head.appendChild(s);
  });

export default function Pagamento({ slug, lojaNome, cor, whats, pedidoId, numero, valor, email: emailInicial, chavePublica, statusInicial, expirado, infinitePay = false }: {
  slug: string; lojaNome: string; cor: string; whats: string | null; pedidoId: string; numero: number | null; valor: number; email: string; chavePublica: string | null; statusInicial: string | null; expirado: boolean; infinitePay?: boolean;
}) {
  const [aba, setAba] = useState<Aba>("pix");
  const [indo, setIndo] = useState(false);
  async function vaiInfinitePay() {
    setErro("");
    setIndo(true);
    try {
      const r = await fetch("/api/infinitepay/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedido_id: pedidoId }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.erro ?? "Não consegui abrir o pagamento.");
      window.location.href = d.url;
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao abrir o pagamento.");
      setIndo(false);
    }
  }
  const [status, setStatus] = useState<string | null>(statusInicial === "approved" || statusInicial === "in_process" ? statusInicial : null);
  const [email, setEmail] = useState(emailInicial);
  // Compra aprovada = conversão nos pixels (uma vez só por pedido).
  useEffect(() => {
    if (status !== "approved") return;
    const t = setTimeout(() => {
      if (!compraJaContada(pedidoId)) rastreia("Purchase", { valor, pedido: pedidoId });
    }, 600);
    return () => clearTimeout(t);
  }, [status, pedidoId, valor]);
  const [pix, setPix] = useState<PixDados | null>(null);
  const [pixOcupado, setPixOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [cartaoPronto, setCartaoPronto] = useState(false);
  const brick = useRef<MpBrick | null>(null);
  const iniciou = useRef(false);

  const gerarPix = useCallback(async (mail: string) => {
    setErro("");
    setPixOcupado(true);
    try {
      const r = await fetch("/api/mp/pix", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedido_id: pedidoId, email: mail }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro ?? "Não consegui gerar o Pix.");
      setPix(d);
      if (d.status === "approved") setStatus("approved");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha ao gerar o Pix.");
    }
    setPixOcupado(false);
  }, [pedidoId]);

  // Pix gerado sozinho quando já sabemos o e-mail do cliente.
  useEffect(() => {
    if (infinitePay || expirado || status || iniciou.current || !chavePublica || !/^\S+@\S+\.\S+$/.test(emailInicial)) return;
    iniciou.current = true;
    gerarPix(emailInicial);
  }, [infinitePay, expirado, status, chavePublica, emailInicial, gerarPix]);

  // Confere o pagamento a cada poucos segundos enquanto o Pix está aberto.
  useEffect(() => {
    if (!pix || status) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/mp/status?pedido=${pedidoId}`, { cache: "no-store" }).then((x) => x.json()).catch(() => null);
      if (r?.status === "approved" || r?.status === "in_process") setStatus(r.status);
      if (r?.status === "cancelled" || r?.status === "expired") setPix(null);
    }, 4000);
    return () => clearInterval(t);
  }, [pix, status, pedidoId]);

  const [agora, setAgora] = useState(0);
  useEffect(() => {
    if (!pix?.expira_em || status) return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [pix, status]);
  const restante = pix?.expira_em && agora && !status ? Math.max(0, Math.round((new Date(pix.expira_em).getTime() - agora) / 1000)) : null;

  // Formulário de cartão (Card Payment Brick): os dados vão direto ao Mercado Pago, nunca ao nosso servidor.
  useEffect(() => {
    if (aba !== "cartao" || cartaoPronto || status || expirado || !chavePublica) return;
    let vivo = true;
    (async () => {
      try {
        await carregaSdk();
        const mp = new window.MercadoPago!(chavePublica, { locale: "pt-BR" });
        const b = await mp.bricks().create("cardPayment", "brick-cartao", {
          initialization: { amount: valor, ...(emailInicial ? { payer: { email: emailInicial } } : {}) },
          customization: { visual: { hideFormTitle: true, style: { theme: "default" } }, paymentMethods: { maxInstallments: 12 } },
          callbacks: {
            onReady: () => {},
            onError: () => setErro("Confira os dados do cartão e tente de novo."),
            onSubmit: (formData: unknown) =>
              new Promise<void>((resolve, reject) => {
                setErro("");
                fetch("/api/mp/cartao", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pedido_id: pedidoId, formData }) })
                  .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
                  .then(({ ok, d }) => {
                    if (!ok) throw new Error(d.erro ?? "Não consegui processar o cartão.");
                    if (d.status === "approved" || d.status === "in_process" || d.status === "pending") { setStatus(d.status === "approved" ? "approved" : "in_process"); return resolve(); }
                    throw new Error(d.motivo ?? "O pagamento foi recusado.");
                  })
                  .catch((e) => { setErro(e instanceof Error ? e.message : "Falha no pagamento."); reject(); });
              }),
          },
        });
        if (!vivo) return b.unmount();
        brick.current = b;
        setCartaoPronto(true);
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Não consegui abrir o pagamento por cartão.");
      }
    })();
    return () => { vivo = false; };
  }, [aba, cartaoPronto, status, expirado, chavePublica, valor, emailInicial, pedidoId]);

  useEffect(() => () => brick.current?.unmount(), []);

  async function copia() {
    if (!pix?.qr) return;
    try { await navigator.clipboard.writeText(pix.qr); setCopiado(true); setTimeout(() => setCopiado(false), 2500); } catch {}
  }
  const mm = restante != null ? `${String(Math.floor(restante / 60)).padStart(2, "0")}:${String(restante % 60).padStart(2, "0")}` : null;

  if (status) {
    const ok = status === "approved";
    return (
      <main className="mx-auto max-w-md space-y-5 px-4 py-14 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full text-white" style={{ background: ok ? "#16a34a" : "#d97706" }}>
          {ok ? <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg> : <span className="text-3xl">…</span>}
        </div>
        <h1 className="text-2xl font-extrabold">{ok ? "Pagamento aprovado!" : "Pagamento em análise"}</h1>
        <p className="text-zinc-600">{ok ? `Recebemos ${brl(valor)}. A ${lojaNome} já foi avisada e vai preparar o seu pedido.` : "Estamos confirmando o seu pagamento. Assim que for aprovado, a loja é avisada automaticamente."}</p>
        {whats && <a href={`https://wa.me/${whats}?text=${encodeURIComponent(`Olá! Acabei de pagar o pedido #${numero ?? ""} na ${lojaNome}.`)}`} className="block rounded-xl bg-[#25d366] py-3.5 text-sm font-extrabold uppercase tracking-widest text-white">Falar com a loja no WhatsApp</a>}
        <Link href={`/catalogo/${slug}`} className="block rounded-xl border border-zinc-300 py-3 text-sm font-semibold">Voltar ao catálogo</Link>
      </main>
    );
  }

  if (expirado || !chavePublica) {
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-14 text-center">
        <h1 className="text-xl font-extrabold">{expirado ? "Este pedido expirou" : "Pagamento indisponível no momento"}</h1>
        <p className="text-zinc-600">{expirado ? "Volte ao catálogo e faça o pedido de novo." : "Fale com a loja para combinar o pagamento."}</p>
        {whats && <a href={`https://wa.me/${whats}`} className="block rounded-xl bg-[#25d366] py-3.5 text-sm font-extrabold uppercase tracking-widest text-white">Falar com a loja</a>}
        <Link href={`/catalogo/${slug}`} className="block rounded-xl border border-zinc-300 py-3 text-sm font-semibold">Voltar ao catálogo</Link>
      </main>
    );
  }

  if (infinitePay) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
          <p className="text-xs uppercase tracking-widest text-zinc-400">Pedido #{numero} · {lojaNome}</p>
          <p className="mt-1 text-3xl font-extrabold">{brl(valor)}</p>
          <p className="mt-3 text-sm text-zinc-600">Você paga por <b>Pix</b> ou <b>cartão de crédito em até 12x</b> numa página segura da InfinitePay e volta para cá em seguida.</p>
          <ErroWhats mensagem={erro} whatsapp={whats} nomeLoja={lojaNome} className="mt-4" />
          <button onClick={vaiInfinitePay} disabled={indo} className="mt-5 w-full rounded-xl py-3.5 text-sm font-extrabold uppercase tracking-widest text-white disabled:opacity-60" style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}>{indo ? "Abrindo..." : "Pagar agora"}</button>
        </div>
        <p className="mt-4 text-center text-xs text-zinc-400">Pagamento processado pela InfinitePay. O valor cai direto na conta da loja.</p>
        <Link href={`/catalogo/${slug}/carrinho`} className="mt-2 block text-center text-xs text-zinc-400 underline">Voltar ao carrinho</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <div className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm">
        <p className="text-xs uppercase tracking-widest text-zinc-400">Pedido #{numero} · {lojaNome}</p>
        <p className="mt-1 text-3xl font-extrabold">{brl(valor)}</p>

        <div className="mt-5 grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-sm font-semibold">
          {(["pix", "cartao"] as const).map((a) => (
            <button key={a} onClick={() => { setErro(""); setAba(a); }} className={`rounded-lg py-2 transition ${aba === a ? "bg-white shadow-sm" : "text-zinc-500"}`}>{a === "pix" ? "Pix" : "Cartão de crédito"}</button>
          ))}
        </div>

        <ErroWhats mensagem={erro} whatsapp={whats} nomeLoja={lojaNome} className="mt-4" />

        <div className={aba === "pix" ? "mt-5" : "hidden"}>
          {!pix && !/^\S+@\S+\.\S+$/.test(emailInicial) && (
            <form onSubmit={(e) => { e.preventDefault(); gerarPix(email); }} className="space-y-3">
              <label className="block text-sm">Seu e-mail
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com" className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2.5 outline-none focus:border-zinc-900" />
              </label>
              <button disabled={pixOcupado} className="w-full rounded-xl py-3.5 text-sm font-extrabold uppercase tracking-widest text-white disabled:opacity-60" style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}>{pixOcupado ? "Gerando..." : "Gerar Pix"}</button>
            </form>
          )}
          {!pix && /^\S+@\S+\.\S+$/.test(emailInicial) && (pixOcupado ? <p className="py-10 text-center text-sm text-zinc-500">Gerando o Pix...</p> : erro && <button onClick={() => gerarPix(emailInicial)} className="w-full rounded-xl border border-zinc-300 py-3 text-sm font-semibold">Tentar de novo</button>)}
          {pix && (
            <div className="space-y-4 text-center">
              {pix.qr_base64 && <img alt="QR Code Pix" src={`data:image/png;base64,${pix.qr_base64}`} className="mx-auto h-56 w-56 rounded-xl border border-zinc-200 p-2" />}
              <p className="text-sm text-zinc-500">Abra o app do seu banco, escolha Pix e leia o QR Code, ou use o código abaixo.</p>
              <div className="rounded-xl bg-zinc-50 p-3 text-left text-[11px] break-all text-zinc-500 select-all">{pix.qr}</div>
              <button onClick={copia} className="w-full rounded-xl py-3.5 text-sm font-extrabold uppercase tracking-widest text-white" style={{ background: copiado ? "#16a34a" : cor }}>{copiado ? "Código copiado ✓" : "Copiar código Pix"}</button>
              <p className="flex items-center justify-center gap-2 text-xs text-zinc-500">
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-600" />
                Aguardando o pagamento{mm ? ` · expira em ${mm}` : ""}
              </p>
            </div>
          )}
        </div>

        <div className={aba === "cartao" ? "mt-5" : "hidden"}>
          <div className="relative mx-auto mb-5 aspect-[1.586/1] w-full max-w-[19rem] overflow-hidden rounded-2xl p-5 text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${cor}, #0b0b12 135%)` }}>
            <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full" style={{ background: "rgba(255,255,255,.10)" }} />
            <div className="pointer-events-none absolute -bottom-16 -left-8 h-44 w-44 rounded-full" style={{ background: "rgba(255,255,255,.05)" }} />
            <div className="relative flex items-start justify-between">
              <span className="h-8 w-11 rounded-md bg-gradient-to-br from-amber-200 to-amber-500/90" />
              <span className="max-w-[55%] truncate text-right text-xs font-bold uppercase tracking-widest opacity-90">{lojaNome}</span>
            </div>
            <p className="relative mt-6 font-mono text-lg tracking-[0.18em] opacity-95">•••• •••• •••• ••••</p>
            <div className="relative mt-4 flex items-end justify-between text-[10px] uppercase tracking-widest opacity-80">
              <span>Nome do titular</span>
              <span>MM/AA</span>
            </div>
          </div>
          {!cartaoPronto && !erro && <p className="py-10 text-center text-sm text-zinc-500">Carregando o formulário seguro...</p>}
          <div id="brick-cartao" />
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-zinc-400">Pagamento seguro processado pelo Mercado Pago. O valor cai direto na conta da loja.</p>
      <Link href={`/catalogo/${slug}/carrinho`} className="mt-2 block text-center text-xs text-zinc-400 underline">Voltar ao carrinho</Link>
    </main>
  );
}
