import { aplicaPagamentoAssinatura, buscaPagamentoPlataforma, confereAssinaturaMp, lerRef } from "@/lib/assinatura";
import { confereAssinaturaSyncPay, confereSyncPay } from "@/lib/syncpay";
import { lojaDoUsuario } from "../_loja";

export const maxDuration = 20;

/** Consulta o pagamento (usado pela tela enquanto espera o Pix). Se já foi pago, renova a loja na hora. */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const sa = new URL(request.url).searchParams.get("sa") ?? "";
  if (sa) { // Pix Automático (assinatura da Sync Pay)
    const r = await confereAssinaturaSyncPay(sa).catch(() => null);
    if (!r || r.lojaId !== loja.id) return Response.json({ erro: "Assinatura não encontrada." }, { status: 404 });
    return Response.json({ status: r.pago ? "approved" : r.status === "cancelled" ? "cancelled" : "pending" });
  }
  const sub = new URL(request.url).searchParams.get("sub") ?? "";
  if (sub) {
    const r = /^[0-9a-f]{32}$/i.test(sub) ? await confereAssinaturaMp(sub).catch(() => null) : null;
    if (!r || r.lojaId !== loja.id) return Response.json({ erro: "Assinatura não encontrada." }, { status: 404 });
    return Response.json({ status: r.pago ? "approved" : r.status === "cancelled" ? "cancelled" : "pending" });
  }
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    const r = await confereSyncPay(id).catch(() => null);
    if (!r || r.lojaId !== loja.id) return Response.json({ erro: "Pagamento não encontrado." }, { status: 404 });
    return Response.json({ status: r.status });
  }
  if (!/^\d+$/.test(id)) return Response.json({ erro: "Pagamento inválido." }, { status: 400 });
  const pg = await buscaPagamentoPlataforma(id);
  if (!pg || lerRef(pg.external_reference)?.lojaId !== loja.id) return Response.json({ erro: "Pagamento não encontrado." }, { status: 404 });
  await aplicaPagamentoAssinatura(pg).catch(() => null);
  return Response.json({ status: pg.status });
}
