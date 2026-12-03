import { clienteAdmin } from "@/lib/supabase/admin";
import { buscaPagamento, tokenDaLoja } from "@/lib/mercadopago";

export const maxDuration = 20;

/** Aviso do Mercado Pago: confere o pagamento direto na API deles (com o token da loja) antes de marcar o pedido como pago. */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const lojaId = url.searchParams.get("loja") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(lojaId)) return new Response("ok");
  const corpo = await request.json().catch(() => null);
  const tipo = corpo?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const pagamentoId = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !/^\d+$/.test(pagamentoId)) return new Response("ok");

  const token = await tokenDaLoja(lojaId);
  if (!token) return new Response("ok");
  const pg = await buscaPagamento(token, pagamentoId);
  if (!pg?.external_reference) return new Response("ok");

  const db = clienteAdmin();
  const aprovado = pg.status === "approved";
  const { data: ped } = await db.from("pedidos").select("id,status").eq("id", pg.external_reference).eq("loja_id", lojaId).maybeSingle();
  if (!ped) return new Response("ok");
  await db.from("pedidos").update({
    pagamento_id: String(pg.id),
    pagamento_status: pg.status,
    pagamento_meio: pg.payment_type_id ?? null,
    ...(aprovado ? { valor_pago: pg.transaction_amount ?? null, pago_em: new Date().toISOString(), ...(["novo", "negociacao"].includes(ped.status) ? { status: "pago" } : {}) } : {}),
  }).eq("id", ped.id);
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
