import { clienteAdmin } from "@/lib/supabase/admin";

const API = "https://api.checkout.infinitepay.io";

/** InfiniteTag sem o "$" (e sem "@"). Devolve null se não parecer uma tag válida. */
export function normalizaHandle(bruto: unknown): string | null {
  let h = String(bruto ?? "").trim();
  // Aceita também um link colado (ex.: https://.../sualoja): usa o primeiro trecho do caminho que não seja genérico.
  if (/^(https?:\/\/|www\.|[\w-]+\.(io|com|me)\/)/i.test(h)) {
    try {
      const u = new URL(/^https?:/i.test(h) ? h : `https://${h}`);
      const p = u.pathname.split("/").map((x) => decodeURIComponent(x).replace(/^[$@]+/, "")).filter((x) => x && !/^(pay|checkout|link|links|l|p|c|loja|tag)$/i.test(x));
      if (p[0]) h = p[0];
    } catch { /* segue com o texto original */ }
  }
  h = h.replace(/^[$@]+/, "");
  return /^[A-Za-z0-9_.-]{2,50}$/.test(h) ? h : null;
}

export type ClienteLink = { nome?: string; email?: string | null; whatsapp?: string | null; cep?: string; rua?: string; numero?: string; complemento?: string | null; bairro?: string | null; cidade?: string; uf?: string } | null;

/** Primeira URL https encontrada na resposta (a documentação não fixa o nome do campo). */
function achaUrl(v: unknown, prof = 0): string | null {
  if (typeof v === "string") return /^https:\/\//i.test(v) ? v : null;
  if (!v || typeof v !== "object" || prof > 3) return null;
  const o = v as Record<string, unknown>;
  for (const k of ["url", "link", "checkout_url", "invoice_url", "payment_url"]) {
    const u = achaUrl(o[k], prof + 1);
    if (u) return u;
  }
  for (const x of Object.values(o)) { const u = achaUrl(x, prof + 1); if (u) return u; }
  return null;
}

const traduz = (msg: string) =>
  /external_checkout_not_enabled/i.test(msg) ? "Ative o Checkout Integrado na InfinitePay (Configurações do Checkout → Habilitar checkout integrado) e tente de novo."
  : /handle/i.test(msg) ? "Não encontrei essa InfiniteTag na InfinitePay. Confira se digitou igual ao app (sem o $)."
  : "A InfinitePay recusou o pedido. Confira a InfiniteTag e se o Checkout Integrado está ativo.";

/** Cria o link de pagamento (Pix ou cartão em até 12x) na InfinitePay. O cliente paga na página deles. */
export async function criaLinkInfinitePay(a: { handle: string; pedidoId: string; numero: number | null; nomeLoja: string; valor: number; origem: string; slug: string; cliente?: ClienteLink }): Promise<string> {
  const centavos = Math.round(a.valor * 100);
  if (!(centavos >= 100)) throw new Error("O valor mínimo de pagamento é R$ 1,00.");
  const c = a.cliente ?? null;
  const fone = (c?.whatsapp ?? "").replace(/\D/g, "");
  const body: Record<string, unknown> = {
    handle: a.handle,
    order_nsu: a.pedidoId,
    items: [{ quantity: 1, price: centavos, description: `Pedido #${a.numero ?? ""} · ${a.nomeLoja}`.slice(0, 120) }],
    redirect_url: `${a.origem}/catalogo/${a.slug}/pagamento?pedido=${a.pedidoId}`,
    webhook_url: `${a.origem}/api/infinitepay/webhook`,
  };
  const cli: Record<string, string> = {};
  if (c?.nome) cli.name = c.nome;
  if (c?.email) cli.email = c.email;
  if (fone.length >= 10) cli.phone_number = `+${fone.startsWith("55") ? fone : "55" + fone}`;
  if (Object.keys(cli).length) body.customer = cli;
  const envia = async (corpo: Record<string, unknown>) => {
    try {
      const r = await fetch(`${API}/links`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(15_000) });
      return { r, d: (await r.json().catch(() => null)) as Record<string, unknown> | null };
    } catch {
      throw new Error("Não consegui falar com a InfinitePay agora. Tente de novo.");
    }
  };
  let { r, d } = await envia(body);
  // Dados do cliente (telefone, e-mail) mal formatados podem fazer a InfinitePay recusar: tenta de novo só com o essencial.
  if ((!r.ok || d?.success === false) && body.customer) {
    const { customer: _c, ...semCliente } = body;
    void _c;
    const t = await envia(semCliente);
    if (t.r.ok && t.d?.success !== false) { r = t.r; d = t.d; }
  }
  if (!r.ok || d?.success === false) {
    const bruto = JSON.stringify(d ?? "");
    console.error("InfinitePay recusou o link", r.status, bruto.slice(0, 500));
    const base = traduz(bruto);
    // Mensagem genérica: anexa o motivo original (curto) para o lojista/suporte conseguir diagnosticar.
    const motivo = /Ative o Checkout|InfiniteTag/.test(base) && base.startsWith("A InfinitePay recusou") ? ` (detalhe: ${r.status} ${bruto.replace(/[{}"\\]/g, "").slice(0, 160)})` : "";
    throw new Error(base + motivo);
  }
  const url = achaUrl(d);
  if (!url) throw new Error("A InfinitePay não devolveu o link de pagamento.");
  await clienteAdmin().from("pedidos").update({ infinitepay_valor: centavos, pagamento_meio: "infinitepay", pagamento_status: "pending" }).eq("id", a.pedidoId).neq("pagamento_status", "approved");
  return url;
}

/** Testa se a InfiniteTag existe e está com o Checkout Integrado ligado (cria um link de R$ 1,00 que ninguém usa). */
export async function testaHandle(handle: string): Promise<string | null> {
  try {
    const r = await fetch(`${API}/links`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle, items: [{ quantity: 1, price: 100, description: "Teste de conexão Catalogol" }] }), signal: AbortSignal.timeout(15_000) });
    const d = await r.json().catch(() => null);
    if (!r.ok || d?.success === false) return traduz(JSON.stringify(d ?? ""));
    return null;
  } catch {
    return "Não consegui falar com a InfinitePay agora. Tente de novo.";
  }
}

type Conferido = { paid: boolean; amount: number; paid_amount: number; installments: number; capture_method: string };

/** Pergunta à InfinitePay se o pagamento aconteceu de verdade (o aviso do webhook não tem assinatura). */
export async function conferePagamento(handle: string, orderNsu: string, transactionNsu: string, slug: string): Promise<Conferido | null> {
  try {
    const r = await fetch(`${API}/payment_check`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ handle, order_nsu: orderNsu, transaction_nsu: transactionNsu, slug }), signal: AbortSignal.timeout(12_000) });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.success || !d?.paid) return null;
    return { paid: true, amount: Number(d.amount ?? 0), paid_amount: Number(d.paid_amount ?? 0), installments: Number(d.installments ?? 1), capture_method: String(d.capture_method ?? "") };
  } catch {
    return null;
  }
}

/** Confere e marca o pedido como pago (idempotente). Devolve true se o pedido está pago. */
export async function confirmaPedidoInfinitePay(pedidoId: string, transactionNsu: string, slug: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(pedidoId) || !transactionNsu || !slug) return false;
  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,status,loja_id,pagamento_status,infinitepay_valor").eq("id", pedidoId).maybeSingle();
  if (!p) return false;
  if (p.pagamento_status === "approved") return true;
  const { data: loja } = await db.from("lojas").select("infinitepay_handle,pagamento_provedor").eq("id", p.loja_id).maybeSingle();
  if (!loja?.infinitepay_handle || loja.pagamento_provedor !== "infinitepay") return false;
  const c = await conferePagamento(loja.infinitepay_handle, p.id, transactionNsu, slug);
  if (!c || !p.infinitepay_valor || c.amount < p.infinitepay_valor) return false;
  await db.from("pedidos").update({
    pagamento_id: transactionNsu,
    pagamento_status: "approved",
    pagamento_meio: c.capture_method === "pix" ? "pix" : "credit_card",
    pagamento_parcelas: c.installments || null,
    valor_pago: c.amount / 100,
    pago_em: new Date().toISOString(),
    ...(["novo", "negociacao"].includes(p.status) ? { status: "pago" } : {}),
  }).eq("id", p.id);
  return true;
}
