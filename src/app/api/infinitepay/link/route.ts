import { pedidoPagavel } from "@/lib/pagamento-cliente";
import { criaLinkInfinitePay, type ClienteLink } from "@/lib/infinitepay";

export const maxDuration = 25;

/** Cliente (sem login) escolheu pagar: cria o link da InfinitePay com o valor recalculado no servidor. */
export async function POST(request: Request) {
  const c = await request.json().catch(() => null);
  const r = await pedidoPagavel(String(c?.pedido_id ?? ""), { infinitepay: true });
  if ("erro" in r) return Response.json({ erro: r.erro }, { status: r.status });
  try {
    const url = await criaLinkInfinitePay({ handle: r.handle!, pedidoId: r.pedido.id, numero: r.pedido.numero, nomeLoja: r.loja.nome, valor: r.valor, origem: new URL(request.url).origin, slug: r.loja.slug, cliente: r.pedido.cliente as ClienteLink });
    return Response.json({ url });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao criar o pagamento." }, { status: 502 });
  }
}
