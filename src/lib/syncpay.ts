import QRCode from "qrcode";
import { clienteAdmin } from "@/lib/supabase/admin";
import { aplicaPagamentoAssinatura, refExterna, type PlanoAss, valorDoPlano } from "@/lib/assinatura";
import type { PagamentoMp } from "@/lib/mercadopago";

const BASE = "https://api.syncpayments.com.br/api/partner";
/** Pix da mensalidade pela Sync Pay (cartão fica no Mercado Pago, salvo SYNCPAY_PUBLIC_KEY definida). ASSINATURA_PROVEDOR=mp tira a Sync Pay e manda tudo pro Mercado Pago. */
export const temSyncPay = () => process.env.ASSINATURA_PROVEDOR !== "mp" && !!process.env.SYNCPAY_CLIENT_ID && !!process.env.SYNCPAY_CLIENT_SECRET;
/** Chave pública (pk_live_...) do formulário de cartão da Sync Pay; sem ela o cartão não aparece por esse caminho. */
export const chaveCartaoSyncPay = () => (temSyncPay() ? (process.env.SYNCPAY_PUBLIC_KEY ?? "") : "");

// Token vale 1 hora; guardamos em memória do servidor para não pedir a cada cobrança.
let cache: { token: string; ate: number } | null = null;
async function token(): Promise<string> {
  if (cache && cache.ate > Date.now() + 60_000) return cache.token;
  const r = await fetch(`${BASE}/v1/auth-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: process.env.SYNCPAY_CLIENT_ID, client_secret: process.env.SYNCPAY_CLIENT_SECRET }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error("A Sync Pay recusou as credenciais.");
  cache = { token: d.access_token as string, ate: Date.now() + (Number(d.expires_in) || 3600) * 1000 };
  return cache.token;
}

/** Gera o Pix da mensalidade e já registra a cobrança (pendente) para o webhook saber de qual loja é. */
export async function criaPixSyncPay(o: { lojaId: string; nome: string; plano: PlanoAss; origem: string }) {
  const valor = valorDoPlano(o.plano);
  const r = await fetch(`${BASE}/v1/cash-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({ amount: valor, description: `Catalogol ${o.plano} - ${o.nome}`.slice(0, 200), webhook_url: `${o.origem}/api/assinatura/syncpay` }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.identifier || !d.pix_code) throw new Error(d.message ?? "A Sync Pay não gerou o Pix.");
  const { error } = await clienteAdmin().from("assinatura_pagamentos").insert({ loja_id: o.lojaId, plano: o.plano, valor, mp_id: String(d.identifier), status: "pending", meio: "pix", provedor: "syncpay" });
  if (error) throw new Error(error.message);
  const png = await QRCode.toDataURL(String(d.pix_code), { margin: 1, width: 420 });
  return { id: String(d.identifier), qr: String(d.pix_code), qr_base64: png.replace(/^data:image\/png;base64,/, "") };
}

const MAPA: Record<string, string> = { completed: "approved", pending: "pending", failed: "cancelled", refused: "cancelled", refunded: "refunded", refunding: "refunded", chargeback: "refunded", med: "refunded" };

/**
 * Confere a cobrança direto na API da Sync Pay (nunca confia no corpo do webhook) e, se estiver paga,
 * renova a loja pela mesma rotina do Mercado Pago. Devolve null se o id não for uma cobrança nossa.
 */
export async function confereSyncPay(identifier: string): Promise<{ status: string; lojaId: string } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(identifier)) return null;
  const db = clienteAdmin();
  const { data: linha } = await db.from("assinatura_pagamentos").select("loja_id,plano").eq("mp_id", identifier).eq("provedor", "syncpay").maybeSingle();
  if (!linha) return null;
  const r = await fetch(`${BASE}/v2/transactions/${identifier}`, { headers: { Accept: "application/json", Authorization: `Bearer ${await token()}` }, cache: "no-store" });
  if (!r.ok) throw new Error(`Sync Pay respondeu ${r.status}`);
  const t = ((await r.json()) as { data?: { transaction?: { status?: string; amount?: number; paid_at?: string | null; payment_method?: string } } }).data?.transaction;
  const status = MAPA[t?.status ?? ""] ?? "pending";
  const pg: PagamentoMp = {
    id: identifier,
    status,
    payment_type_id: t?.payment_method === "credit_card" ? "credit_card" : "pix",
    transaction_amount: Number(t?.amount ?? 0),
    date_approved: t?.paid_at ? new Date(t.paid_at.includes("T") ? t.paid_at : t.paid_at.replace(" ", "T") + "Z").toISOString() : null,
    external_reference: refExterna(linha.loja_id as string, linha.plano as PlanoAss),
  };
  await aplicaPagamentoAssinatura(pg);
  return { status, lojaId: linha.loja_id as string };
}

/** Cobra o cartão com o token gerado no formulário da Sync Pay (os dados do cartão nunca passam pelo nosso servidor). */
export async function cobraCartaoSyncPay(o: { lojaId: string; nome: string; plano: PlanoAss; token: string; ip: string; userAgent: string; origem: string }) {
  const valor = valorDoPlano(o.plano);
  const r = await fetch(`${BASE}/v1/credit-card`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${await token()}` },
    body: JSON.stringify({
      amount: valor,
      card: { token: o.token },
      installments: 1,
      description: `Catalogol ${o.plano} - ${o.nome}`.slice(0, 200),
      webhook_url: `${o.origem}/api/assinatura/syncpay`,
      device: { ip: o.ip, user_agent: o.userAgent.slice(0, 500), page_url: `${o.origem}/painel/assinatura`, metadata: { loja_id: o.lojaId, plano: o.plano } },
    }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 403) throw new Error("O pagamento foi barrado pela análise de segurança. Use outro cartão ou pague por Pix.");
  if (r.status === 409) throw new Error("Esse cartão já foi enviado. Preencha os dados de novo.");
  if (r.status === 422) throw new Error(d.message ?? "O cartão foi recusado. Confira os dados ou use outro cartão.");
  const id = d?.data?.transaction_id;
  if (!r.ok || !id) throw new Error("O pagamento está em análise. Se debitar, sua loja é liberada sozinha em instantes.");
  const { error } = await clienteAdmin().from("assinatura_pagamentos").insert({ loja_id: o.lojaId, plano: o.plano, valor, mp_id: String(id), status: "pending", meio: "credit_card", provedor: "syncpay" });
  if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  const conf = await confereSyncPay(String(id)).catch(() => null);
  return { id: String(id), status: conf?.status ?? "pending" };
}
