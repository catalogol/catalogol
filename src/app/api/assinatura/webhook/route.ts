import { aplicaPagamentoAssinatura, buscaPagamentoPlataforma, lerRef } from "@/lib/assinatura";

export const maxDuration = 20;

/**
 * Aviso do Mercado Pago (evento "Pagamentos") da conta da plataforma. O pagamento é sempre
 * conferido na API deles antes de renovar qualquer loja, então um aviso falso não faz nada.
 */
export async function POST(request: Request) {
  const url = new URL(request.url);
  const corpo = await request.json().catch(() => null);
  const tipo = corpo?.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic");
  const id = String(corpo?.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !/^\d+$/.test(id)) return new Response("ok");
  try {
    const pg = await buscaPagamentoPlataforma(id);
    if (pg && lerRef(pg.external_reference)) await aplicaPagamentoAssinatura(pg);
  } catch {
    return new Response("erro", { status: 500 }); // o Mercado Pago tenta de novo
  }
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
