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
export async function criaPixSyncPay(o: { lojaId: string; nome: string; email?: string; plano: PlanoAss; origem: string }) {
  const valor = valorDoPlano(o.plano);
  const chama = async (comCliente: boolean) => fetch(`${BASE}/v1/cash-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${await token()}` },
    // O cliente (nome e e-mail do lojista) vai junto: sem isso o painel da Sync Pay mostra a cobrança pendente no nome do dono da conta.
    body: JSON.stringify({ amount: valor, description: `Catalogol ${o.plano} - ${o.nome}`.slice(0, 200), webhook_url: `${o.origem}/api/assinatura/syncpay`, ...(comCliente ? { client: { name: o.nome.slice(0, 120), ...(o.email ? { email: o.email } : {}) } } : {}) }),
    cache: "no-store",
  });
  let r = await chama(true);
  if (!r.ok && r.status >= 400 && r.status < 500) r = await chama(false); // se a Sync Pay recusar os dados do cliente, gera o Pix sem eles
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

/* ───────── Pix Automático (assinatura da Sync Pay): o lojista autoriza uma vez no banco e a renovação é sozinha ───────── */

const UUID = /^[0-9a-f-]{36}$/i;
async function sp(caminho: string, init?: RequestInit) {
  const r = await fetch(`${BASE}${caminho}`, { ...init, headers: { Accept: "application/json", "Content-Type": "application/json", Authorization: `Bearer ${await token()}`, ...(init?.headers ?? {}) }, cache: "no-store" });
  const d = (await r.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  return { ok: r.ok, status: r.status, d };
}

/** Token do plano da Sync Pay para esta periodicidade (cria na primeira vez e guarda; refaz se o preço mudou). */
async function tokenDoPlano(plano: PlanoAss): Promise<string> {
  const db = clienteAdmin();
  const valor = valorDoPlano(plano);
  const { data } = await db.from("syncpay_planos").select("valor,token").eq("plano", plano).maybeSingle();
  if (data && Number(data.valor) === valor) return data.token as string;
  const r = await sp("/v1/subscription-plans", {
    method: "POST",
    body: JSON.stringify({ name: `Catalogol ${plano}`, amount: valor.toFixed(2), periodicity_days: plano === "anual" ? 365 : 30, billing_methods: ["pix_automatico"], default_billing_method: "pix_automatico" }),
  });
  const t = String(r.d?.token ?? r.d?.data?.token ?? "");
  if (!r.ok || !UUID.test(t)) throw new Error(r.d?.message ?? "A Sync Pay não criou o plano do Pix Automático.");
  const { error } = await db.from("syncpay_planos").upsert({ plano, valor, token: t });
  if (error) throw new Error(error.message);
  return t;
}

/** Cria a adesão e devolve o QR Code de autorização (o lojista autoriza no app do banco). */
export async function aderePixAutomatico(o: { lojaId: string; nome: string; email: string; documento: string; plano: PlanoAss }) {
  const planoToken = await tokenDoPlano(o.plano);
  const r = await sp(`/v1/subscription-plans/${planoToken}/enroll`, {
    method: "POST",
    headers: { "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ name: o.nome.slice(0, 120), email: o.email, document: o.documento.replace(/\D/g, ""), billing_method: "pix_automatico" }),
  });
  const d = r.d?.data ?? r.d;
  const sub = String(d?.subscription_token ?? "");
  if (!r.ok || !UUID.test(sub)) throw new Error(r.status === 422 ? "A Sync Pay não aceitou os dados. Confira o CPF ou CNPJ e o e-mail." : (r.d?.message ?? "A Sync Pay não criou a autorização do Pix Automático."));
  const db = clienteAdmin();
  let qr: string | null = d?.payment?.qr_code ? String(d.payment.qr_code) : null;
  if (!qr) { // adesão repetida enquanto pendente: a Sync Pay não devolve o QR de novo, então usamos o que guardamos
    const { data: g } = await db.from("assinatura_recorrente").select("qr").eq("loja_id", o.lojaId).eq("mp_id", sub).maybeSingle();
    qr = (g?.qr as string | null) ?? null;
  }
  for (let i = 0; !qr && i < 3; i++) { // o QR pode demorar um instante para ficar pronto
    await new Promise((x) => setTimeout(x, 1200));
    const c = await sp(`/v1/subscriptions/${sub}/charges`);
    const ch = (c.d?.data as { payment?: { qr_code?: string | null; pix_code?: string | null } }[] | undefined)?.[0];
    qr = ch?.payment?.qr_code ?? ch?.payment?.pix_code ?? null;
  }
  if (!qr) throw new Error("A Sync Pay ainda não gerou o QR Code. Tente de novo em instantes.");
  const { error } = await db.from("assinatura_recorrente").upsert({ loja_id: o.lojaId, plano: o.plano, mp_id: sub, status: "pending", provedor: "syncpay", qr, atualizado_em: new Date().toISOString() }, { onConflict: "loja_id" });
  if (error) throw new Error(error.message);
  const png = await QRCode.toDataURL(qr, { margin: 1, width: 420 });
  return { id: sub, qr, qr_base64: png.replace(/^data:image\/png;base64,/, "") };
}

/**
 * Confere a assinatura direto na API da Sync Pay (nunca confia no corpo do aviso), atualiza a situação
 * e renova a loja por cada cobrança paga ainda não aplicada. Seguro para rodar várias vezes.
 */
export async function confereAssinaturaSyncPay(subToken: string): Promise<{ lojaId: string; pago: boolean; status: "authorized" | "pending" | "overdue" | "cancelled" } | null> {
  if (!UUID.test(subToken)) return null;
  const db = clienteAdmin();
  const { data: linha } = await db.from("assinatura_recorrente").select("loja_id,plano").eq("mp_id", subToken).eq("provedor", "syncpay").maybeSingle();
  if (!linha) return null;
  const r = await sp(`/v1/subscriptions/${subToken}`);
  if (!r.ok) throw new Error(`Sync Pay respondeu ${r.status}`);
  const s = (r.d?.data ?? r.d) as { status?: string; charges?: { cycle_number: number; amount: string; status: string; paid_at: string | null }[] };
  const lojaId = linha.loja_id as string;
  const plano = linha.plano as PlanoAss;
  let pago = false;
  for (const c of s.charges ?? []) {
    if (c.status !== "paid") continue;
    pago = true;
    await aplicaPagamentoAssinatura({
      id: `sa:${subToken}:${c.cycle_number}`,
      status: "approved",
      payment_type_id: "pix",
      transaction_amount: Number(c.amount),
      date_approved: c.paid_at ? new Date(c.paid_at).toISOString() : null,
      external_reference: refExterna(lojaId, plano),
    });
  }
  const st = s.status ?? "";
  const status = ["cancelled", "expired", "completed"].includes(st) ? "cancelled" : st === "overdue" ? "overdue" : st === "active" || pago ? "authorized" : "pending";
  await db.from("assinatura_recorrente").update({ status, atualizado_em: new Date().toISOString() }).eq("mp_id", subToken);
  return { lojaId, pago, status };
}

/** Cancela a assinatura na Sync Pay (também encerra a autorização no banco). Se ela já não existe lá, considera cancelada. */
export async function cancelaAssinaturaSyncPay(subToken: string) {
  if (!UUID.test(subToken)) return;
  const r = await sp(`/v1/subscriptions/${subToken}/cancel`, { method: "PATCH", body: JSON.stringify({ reason: "Cancelado pelo lojista no painel" }) });
  if (!r.ok && r.status !== 404 && r.status !== 422) throw new Error("Não consegui cancelar agora. Tente de novo em instantes.");
}

/** Cadastra na Sync Pay os avisos de assinatura (um por evento) apontando para o Catalogol. Só o admin chama. Devolve o resultado do teste de cada um. */
export async function cadastraAvisosAssinatura(origem: string) {
  const eventos = ["cobranca_paga", "assinatura_renovada", "assinatura_cancelada", "mandato_cancelado"];
  const out: { evento: string; ok: boolean; http?: number; erro?: string; teste?: unknown }[] = [];
  for (const evento of eventos) {
    const r = await sp("/v1/webhooks", { method: "POST", body: JSON.stringify({ title: `Catalogol ${evento}`, url: `${origem}/api/assinatura/syncpay-assinatura`, event: evento, trigger_all_products: true }) });
    out.push({ evento, ok: r.ok, http: r.status, erro: r.ok ? undefined : String(r.d?.message ?? r.d?.error ?? "falhou"), teste: r.d?.test_delivery });
  }
  return out;
}
