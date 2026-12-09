import { confirmaPedidoInfinitePay } from "@/lib/infinitepay";
import { clienteAdmin } from "@/lib/supabase/admin";

export const maxDuration = 20;

/** Aviso da InfinitePay (pagamento aprovado). Sem assinatura: cada aviso é conferido na própria InfinitePay antes de marcar como pago. */
export async function POST(request: Request) {
  const c = await request.json().catch(() => null);
  const pedidoId = String(c?.order_nsu ?? "");
  const transacao = String(c?.transaction_nsu ?? "");
  const fatura = String(c?.invoice_slug ?? c?.slug ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(pedidoId) || !transacao || !fatura) return Response.json({ ok: false }, { status: 400 });
  const { data: p } = await clienteAdmin().from("pedidos").select("id").eq("id", pedidoId).maybeSingle();
  if (!p) return Response.json({ ok: false }, { status: 400 });
  await confirmaPedidoInfinitePay(pedidoId, transacao, fatura);
  return Response.json({ ok: true });
}
export async function GET() { return new Response("ok"); }
