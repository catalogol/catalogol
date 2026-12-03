import { clienteAdmin } from "@/lib/supabase/admin";
import { aplicaPagamento, buscaOrdem, buscaPagamento, ordemPaga, tokenDaLoja } from "@/lib/mercadopago";

export const maxDuration = 20;

/**
 * Aviso do Mercado Pago (evento "Order"). Uma única URL para todas as lojas conectadas: o `user_id` do aviso
 * diz de qual vendedor é. A ordem é conferida direto na API deles, com o token da loja, antes de marcar como paga.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const corpo = await request.json().catch(() => null);
  const tipo = corpo?.type ?? url.searchParams.get("type");
  const ordemId = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? "");
  const vendedor = String(corpo?.user_id ?? "");

  // Pagamento feito dentro do catálogo (checkout transparente): a loja vem na própria URL de aviso.
  if (tipo === "payment") {
    const lojaId = url.searchParams.get("loja") ?? "";
    const pagId = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(lojaId) || !/^\d+$/.test(pagId)) return new Response("ok");
    const tk = await tokenDaLoja(lojaId);
    const pg = tk ? await buscaPagamento(tk, pagId) : null;
    if (!pg?.external_reference) return new Response("ok");
    const { data: pd } = await clienteAdmin().from("pedidos").select("id,status,pagamento_status").eq("id", pg.external_reference).eq("loja_id", lojaId).maybeSingle();
    if (pd) await aplicaPagamento(pd, pg);
    return new Response("ok");
  }
  if (tipo !== "order" || !/^ORD[0-9A-Z]+$/i.test(ordemId) || !/^\d+$/.test(vendedor)) return new Response("ok");

  const db = clienteAdmin();
  const { data: conexao } = await db.from("lojas_mp").select("loja_id").eq("mp_user_id", vendedor).maybeSingle();
  if (!conexao) return new Response("ok");
  const token = await tokenDaLoja(conexao.loja_id);
  if (!token) return new Response("ok");
  const ordem = await buscaOrdem(token, ordemId);
  if (!ordem?.external_reference) return new Response("ok");

  const { data: ped } = await db.from("pedidos").select("id,status,pagamento_status").eq("id", ordem.external_reference).eq("loja_id", conexao.loja_id).maybeSingle();
  if (!ped) return new Response("ok");
  const paga = ordemPaga(ordem);
  const pg = ordem.transactions?.payments?.[0];
  await db.from("pedidos").update({
    pagamento_id: ordem.id,
    pagamento_status: paga ? "approved" : ordem.status,
    pagamento_meio: pg?.payment_method?.type ?? null,
    pagamento_bandeira: (pg?.payment_method as { id?: string } | undefined)?.id ?? null,
    pagamento_parcelas: (pg as { installments?: number } | undefined)?.installments ?? null,
    ...(paga && ped.pagamento_status !== "approved"
      ? { valor_pago: Number(ordem.total_paid_amount ?? pg?.paid_amount ?? 0) || null, pago_em: new Date().toISOString(), ...(["novo", "negociacao"].includes(ped.status) ? { status: "pago" } : {}) }
      : {}),
  }).eq("id", ped.id);
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
