import { aplicaPagamentoAssinatura, buscaPagamentoPlataforma, lerRef } from "@/lib/assinatura";
import { confereSyncPay } from "@/lib/syncpay";
import { lojaDoUsuario } from "../_loja";

export const maxDuration = 20;

/** Consulta o pagamento (usado pela tela enquanto espera o Pix). Se já foi pago, renova a loja na hora. */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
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
