import { aplicaPagamentoAssinatura, buscaPagamentoPlataforma, confereAssinaturaMp, lerRef, tokenPlataforma } from "@/lib/assinatura";

export const maxDuration = 20;

/**
 * Aviso do Mercado Pago (evento "Pagamentos") da conta da plataforma. O pagamento é sempre
 * conferido na API deles antes de renovar qualquer loja, então um aviso falso não faz nada.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const corpo = await request.json().catch(() => null);
  const tipo = corpo?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const id = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  try {
    // Renovação automática: o aviso só aponta a assinatura ou a cobrança; tudo é conferido na API.
    if (tipo === "subscription_preapproval" && /^[0-9a-f]{32}$/i.test(id)) { await confereAssinaturaMp(id); return new Response("ok"); }
    if (tipo === "subscription_authorized_payment" && /^\d+$/.test(id)) {
      const r = await fetch(`https://api.mercadopago.com/authorized_payments/${id}`, { headers: { Authorization: `Bearer ${tokenPlataforma()}` }, cache: "no-store" });
      const d = r.ok ? await r.json() : null;
      if (d?.preapproval_id) await confereAssinaturaMp(String(d.preapproval_id));
      return new Response("ok");
    }
    if (tipo !== "payment" || !/^\d+$/.test(id)) return new Response("ok");
    const pg = await buscaPagamentoPlataforma(id);
    if (pg && lerRef(pg.external_reference)) await aplicaPagamentoAssinatura(pg);
  } catch {
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
