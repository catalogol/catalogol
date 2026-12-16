import { aplicaPagamentoAssinatura, criaPagamentoPlataforma, refExterna, temPlataforma, valorDoPlano } from "@/lib/assinatura";
import { criaPixSyncPay, temSyncPay } from "@/lib/syncpay";
import { lojaDoUsuario, planoValido } from "../_loja";

export const maxDuration = 20;

/** Gera o Pix da mensalidade (QR Code + copia e cola), válido por 30 minutos. */
export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Entre no painel para pagar." }, { status: 401 });
  if (!temSyncPay() && !temPlataforma()) return Response.json({ erro: "O pagamento automático ainda não foi configurado." }, { status: 503 });
  const c = await request.json().catch(() => null);
  if (!planoValido(c?.plano)) return Response.json({ erro: "Plano inválido." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(loja.email)) return Response.json({ erro: "Sua conta precisa de um e-mail válido." }, { status: 400 });
  if (temSyncPay()) {
    try {
      const p = await criaPixSyncPay({ lojaId: loja.id, nome: loja.nome, email: loja.email, plano: c.plano, origem: new URL(request.url).origin });
      return Response.json({ ...p, expira_em: null, status: "pending" });
    } catch (e) {
      return Response.json({ erro: e instanceof Error ? e.message : "Falha ao gerar o Pix." }, { status: 502 });
    }
  }
  try {
    const pg = await criaPagamentoPlataforma({
      transaction_amount: valorDoPlano(c.plano),
      description: `Catalogol ${c.plano} - ${loja.nome}`.slice(0, 200),
      payment_method_id: "pix",
      payer: { email: loja.email },
      external_reference: refExterna(loja.id, c.plano),
      notification_url: `${new URL(request.url).origin}/api/assinatura/webhook`,
      date_of_expiration: new Date(Date.now() + 30 * 60_000).toISOString().replace("Z", "-00:00"),
    });
    await aplicaPagamentoAssinatura(pg);
    const t = pg.point_of_interaction?.transaction_data;
    if (!t?.qr_code) return Response.json({ erro: "O Mercado Pago não devolveu o QR Code." }, { status: 502 });
    return Response.json({ id: String(pg.id), qr: t.qr_code, qr_base64: t.qr_code_base64 ?? null, expira_em: pg.date_of_expiration ?? null, status: pg.status });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao gerar o Pix." }, { status: 502 });
  }
}
