import { aplicaPagamento, criaPagamento } from "@/lib/mercadopago";
import { pedidoPagavel, urlAviso } from "@/lib/pagamento-cliente";

export const maxDuration = 30;

const MOTIVOS: Record<string, string> = {
  cc_rejected_insufficient_amount: "Saldo ou limite insuficiente.",
  cc_rejected_bad_filled_security_code: "Código de segurança incorreto.",
  cc_rejected_bad_filled_date: "Data de validade incorreta.",
  cc_rejected_bad_filled_other: "Confira os dados do cartão.",
  cc_rejected_call_for_authorize: "Seu banco pediu autorização. Ligue para eles ou use outro cartão.",
  cc_rejected_card_disabled: "Cartão desabilitado. Use outro cartão.",
  cc_rejected_high_risk: "Pagamento recusado por segurança. Tente outro cartão ou pague por Pix.",
  cc_rejected_blacklist: "Não foi possível usar este cartão. Tente outro ou pague por Pix.",
};

/** Cobra o cartão com o token gerado no navegador (os dados do cartão nunca passam por aqui). O valor vem sempre do banco. */
export async function POST(request: Request) {
  const corpo = await request.json().catch(() => null);
  const f = corpo?.formData;
  const r = await pedidoPagavel(String(corpo?.pedido_id ?? ""));
  if ("erro" in r) return Response.json({ erro: r.erro }, { status: r.status });
  if (!f?.token || !f?.payment_method_id || !(Number(f.installments) >= 1) || !f?.payer?.email) return Response.json({ erro: "Dados do cartão incompletos." }, { status: 400 });
  const { pedido, loja, token, valor } = r;
  try {
    const pg = await criaPagamento(token, {
      transaction_amount: valor,
      token: String(f.token),
      description: `Pedido #${pedido.numero ?? ""} - ${loja.nome}`.slice(0, 200),
      installments: Math.min(12, Math.floor(Number(f.installments))),
      payment_method_id: String(f.payment_method_id),
      ...(f.issuer_id ? { issuer_id: Number(f.issuer_id) } : {}),
      payer: { email: String(f.payer.email), ...(f.payer.identification ? { identification: f.payer.identification } : {}) },
      external_reference: pedido.id,
      statement_descriptor: loja.nome.replace(/[^\w ]/g, "").slice(0, 22) || "LOJA",
      notification_url: urlAviso(new URL(request.url).origin, loja.id),
    });
    await aplicaPagamento(pedido, pg);
    return Response.json({ status: pg.status, motivo: pg.status === "rejected" ? (MOTIVOS[pg.status_detail ?? ""] ?? "O pagamento foi recusado. Tente outro cartão ou pague por Pix.") : null });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao processar o cartão." }, { status: 502 });
  }
}
