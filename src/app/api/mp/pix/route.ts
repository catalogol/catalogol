import { aplicaPagamento, buscaPagamento, criaPagamento } from "@/lib/mercadopago";
import { pedidoPagavel, urlAviso } from "@/lib/pagamento-cliente";

export const maxDuration = 20;

/** Gera (ou reaproveita) o Pix do pedido e devolve o QR Code e o código copia e cola. */
export async function POST(request: Request) {
  const corpo = await request.json().catch(() => null);
  const r = await pedidoPagavel(String(corpo?.pedido_id ?? ""));
  if ("erro" in r) return Response.json({ erro: r.erro }, { status: r.status });
  const { pedido, loja, token, valor } = r;
  const dados = (pg: Awaited<ReturnType<typeof buscaPagamento>>) => ({
    status: pg!.status,
    qr: pg!.point_of_interaction?.transaction_data?.qr_code ?? null,
    qr_base64: pg!.point_of_interaction?.transaction_data?.qr_code_base64 ?? null,
    expira_em: pg!.date_of_expiration ?? null,
  });

  // Se já existe um Pix pendente ainda válido para este pedido, mostra o mesmo.
  if (pedido.pagamento_id && pedido.pagamento_meio === "bank_transfer" && pedido.pagamento_status === "pending") {
    const antigo = await buscaPagamento(token, pedido.pagamento_id);
    if (antigo?.status === "pending" && antigo.point_of_interaction?.transaction_data?.qr_code && (!antigo.date_of_expiration || new Date(antigo.date_of_expiration).getTime() > Date.now() + 60_000)) return Response.json(dados(antigo));
  }

  const email = String(corpo?.email ?? pedido.cliente?.email ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) return Response.json({ erro: "Informe um e-mail válido para gerar o Pix." }, { status: 400 });
  const [nome, ...resto] = (pedido.cliente?.nome ?? "Cliente").trim().split(/\s+/);
  try {
    const pg = await criaPagamento(token, {
      transaction_amount: valor,
      description: `Pedido #${pedido.numero ?? ""} - ${loja.nome}`.slice(0, 200),
      payment_method_id: "pix",
      payer: { email, first_name: nome, last_name: resto.join(" ") || nome },
      external_reference: pedido.id,
      notification_url: urlAviso(new URL(request.url).origin, loja.id),
      date_of_expiration: new Date(Date.now() + 30 * 60_000).toISOString().replace("Z", "-00:00"),
    });
    await aplicaPagamento(pedido, pg);
    if (!pg.point_of_interaction?.transaction_data?.qr_code) return Response.json({ erro: "O Mercado Pago não devolveu o QR Code." }, { status: 502 });
    return Response.json(dados(pg));
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao gerar o Pix." }, { status: 502 });
  }
}
