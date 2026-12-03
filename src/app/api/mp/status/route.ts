import { clienteAdmin } from "@/lib/supabase/admin";
import { aplicaPagamento, buscaPagamento, tokenDaLoja } from "@/lib/mercadopago";

export const maxDuration = 15;
export const dynamic = "force-dynamic";

/** Situação do pagamento de um pedido. Se ainda está pendente, confere direto no Mercado Pago (não depende do aviso automático). */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("pedido") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ status: null });
  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,status,loja_id,pagamento_id,pagamento_status").eq("id", id).maybeSingle();
  if (!p) return Response.json({ status: null });
  if (p.pagamento_id && /^\d+$/.test(p.pagamento_id) && ["pending", "in_process", "authorized"].includes(p.pagamento_status ?? "")) {
    const token = await tokenDaLoja(p.loja_id);
    const pg = token ? await buscaPagamento(token, p.pagamento_id) : null;
    if (pg) {
      await aplicaPagamento(p, pg);
      return Response.json({ status: pg.status });
    }
  }
  return Response.json({ status: p.pagamento_status });
}
