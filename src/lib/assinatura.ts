import { clienteAdmin } from "@/lib/supabase/admin";
import { PRECO_ANUAL, PRECO_MENSAL } from "@/app/_landing/config";
import type { PagamentoMp } from "@/lib/mercadopago";

const API = "https://api.mercadopago.com";
export type PlanoAss = "mensal" | "anual";

export const valorDoPlano = (p: PlanoAss) => (p === "anual" ? PRECO_ANUAL : PRECO_MENSAL);

/** Token da conta do Mercado Pago da plataforma (a conta da Nimbus), só no servidor. */
export function tokenPlataforma() {
  const t = process.env.MP_PLATAFORMA_TOKEN;
  if (!t) throw new Error("Falta MP_PLATAFORMA_TOKEN no servidor.");
  return t;
}
export const temPlataforma = () => !!process.env.MP_PLATAFORMA_TOKEN && !!process.env.NEXT_PUBLIC_MP_PLATAFORMA_PUBLIC_KEY;

export async function criaPagamentoPlataforma(corpo: Record<string, unknown>): Promise<PagamentoMp> {
  const r = await fetch(`${API}/v1/payments`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenPlataforma()}`, "X-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(corpo),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.id == null) throw new Error(d.message ?? d.cause?.[0]?.description ?? "O Mercado Pago não aceitou o pagamento.");
  return d as PagamentoMp;
}

export async function buscaPagamentoPlataforma(id: string | number): Promise<PagamentoMp | null> {
  const r = await fetch(`${API}/v1/payments/${encodeURIComponent(String(id))}`, { headers: { Authorization: `Bearer ${tokenPlataforma()}` }, cache: "no-store" });
  return r.ok ? ((await r.json()) as PagamentoMp) : null;
}

export const refExterna = (lojaId: string, plano: PlanoAss) => `ass:${lojaId}:${plano}`;
export function lerRef(ref?: string | null): { lojaId: string; plano: PlanoAss } | null {
  const m = /^ass:([0-9a-f-]{36}):(mensal|anual)$/i.exec(ref ?? "");
  return m ? { lojaId: m[1], plano: m[2] as PlanoAss } : null;
}

/**
 * Grava o pagamento e, na primeira vez que ele aparece como aprovado, renova a loja
 * (+1 mês ou +12 meses a partir do vencimento ou de hoje) e a ativa. Seguro para rodar várias vezes:
 * o webhook, o polling e o retorno do cartão podem chegar juntos.
 * A renovação mexe em lojas.pago_ate, o que dispara a recompensa do Indique e Ganhe.
 */
export async function aplicaPagamentoAssinatura(pg: PagamentoMp): Promise<{ aplicado: boolean; status: string }> {
  const ref = lerRef(pg.external_reference);
  if (!ref) return { aplicado: false, status: pg.status };
  const db = clienteAdmin();
  const mpId = String(pg.id);
  const valor = valorDoPlano(ref.plano);
  const aprovado = pg.status === "approved" && Number(pg.transaction_amount ?? 0) + 0.001 >= valor;

  const { data: existente } = await db.from("assinatura_pagamentos").select("id,aplicado").eq("mp_id", mpId).maybeSingle();
  if (!existente) {
    const { error } = await db.from("assinatura_pagamentos").insert({ loja_id: ref.lojaId, plano: ref.plano, valor, mp_id: mpId, status: pg.status, meio: pg.payment_type_id ?? null });
    if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message);
  }
  await db.from("assinatura_pagamentos").update({ status: pg.status, meio: pg.payment_type_id ?? null }).eq("mp_id", mpId);
  if (!aprovado) return { aplicado: false, status: pg.status };

  // Só quem conseguir virar aplicado=false → true renova (evita renovar duas vezes).
  const { data: claim } = await db.from("assinatura_pagamentos").update({ aplicado: true, pago_em: pg.date_approved ?? new Date().toISOString() }).eq("mp_id", mpId).eq("aplicado", false).select("id");
  if (!claim?.length) return { aplicado: false, status: pg.status };

  const { data: loja } = await db.from("lojas").select("pago_ate").eq("id", ref.lojaId).maybeSingle();
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const base = new Date(`${loja?.pago_ate && loja.pago_ate > hoje ? loja.pago_ate : hoje}T12:00:00Z`);
  base.setUTCMonth(base.getUTCMonth() + (ref.plano === "anual" ? 12 : 1));
  const { error } = await db.from("lojas").update({ pago_ate: base.toISOString().slice(0, 10), plano: ref.plano, ativa: true }).eq("id", ref.lojaId);
  if (error) {
    await db.from("assinatura_pagamentos").update({ aplicado: false }).eq("mp_id", mpId); // tenta de novo no próximo aviso
    throw new Error(error.message);
  }
  return { aplicado: true, status: pg.status };
}

/* ───────── Renovação automática no cartão (Preapproval do Mercado Pago) ───────── */

async function mp(caminho: string, init?: RequestInit) {
  const r = await fetch(`${API}${caminho}`, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokenPlataforma()}`, ...(init?.headers ?? {}) }, cache: "no-store" });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, d };
}

type Assinatura = { id: string; status: string; external_reference?: string };

/** Cria a assinatura com o token do cartão: o Mercado Pago cobra agora e repete a cada 1 ou 12 meses. */
export async function criaAssinaturaMp(p: { lojaId: string; plano: PlanoAss; nome: string; email: string; cardToken: string; origem: string }): Promise<Assinatura> {
  const { ok, d } = await mp("/preapproval", {
    method: "POST",
    headers: { "X-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({
      reason: `Catalogol ${p.plano} - ${p.nome}`.slice(0, 200),
      external_reference: refExterna(p.lojaId, p.plano),
      payer_email: p.email,
      card_token_id: p.cardToken,
      auto_recurring: { frequency: p.plano === "anual" ? 12 : 1, frequency_type: "months", transaction_amount: valorDoPlano(p.plano), currency_id: "BRL" },
      back_url: `${p.origem}/painel/assinatura`,
      status: "authorized",
    }),
  });
  if (!ok || !d.id) throw new Error("Não consegui ativar a renovação automática com esse cartão. Tente outro cartão ou pague por Pix.");
  return d as Assinatura;
}

export async function buscaAssinaturaMp(id: string): Promise<Assinatura | null> {
  const { ok, d } = await mp(`/preapproval/${encodeURIComponent(id)}`);
  return ok ? (d as Assinatura) : null;
}

export async function cancelaAssinaturaMp(id: string) {
  const { ok } = await mp(`/preapproval/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "cancelled" }) });
  if (!ok) throw new Error("Não consegui cancelar agora. Tente de novo em instantes.");
}

/** Guarda a assinatura da loja (uma só: a nova substitui a antiga). */
export async function guardaAssinatura(lojaId: string, plano: PlanoAss, mpId: string, status: string) {
  const { error } = await clienteAdmin().from("assinatura_recorrente").upsert({ loja_id: lojaId, plano, mp_id: mpId, status, atualizado_em: new Date().toISOString() }, { onConflict: "loja_id" });
  if (error) throw new Error(error.message);
}

/**
 * Confere a assinatura direto na API do Mercado Pago (nunca confia no aviso), atualiza o status
 * e renova a loja por cada cobrança aprovada ainda não aplicada. Seguro para rodar várias vezes.
 */
export async function confereAssinaturaMp(preId: string): Promise<{ lojaId: string | null; status: string; pago: boolean }> {
  const pre = await buscaAssinaturaMp(preId);
  const ref = lerRef(pre?.external_reference);
  if (!pre || !ref) return { lojaId: null, status: "desconhecida", pago: false };
  const db = clienteAdmin();
  await db.from("assinatura_recorrente").update({ status: pre.status, atualizado_em: new Date().toISOString() }).eq("mp_id", preId);
  const { ok, d } = await mp(`/authorized_payments/search?preapproval_id=${encodeURIComponent(preId)}`);
  let pago = false;
  if (ok) {
    for (const c of (d.results ?? []) as { payment?: { id?: number | string } }[]) {
      if (!c.payment?.id) continue;
      const pg = await buscaPagamentoPlataforma(c.payment.id);
      if (!pg) continue;
      const r = await aplicaPagamentoAssinatura({ ...pg, external_reference: pg.external_reference || pre.external_reference });
      if (pg.status === "approved") pago = true;
      void r;
    }
  }
  return { lojaId: ref.lojaId, status: pre.status, pago };
}
