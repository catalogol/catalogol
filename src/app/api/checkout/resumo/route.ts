import { calculaValores, type ItemCalc } from "@/lib/valores";

export const maxDuration = 20;

/** Resumo do pedido para o carrinho: preços do banco, cupom, opções de frete e total. Nada aqui grava dados. */
export async function POST(request: Request) {
  const c = await request.json().catch(() => null);
  const lojaId = String(c?.loja_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(lojaId) || !Array.isArray(c?.itens) || c.itens.length === 0 || c.itens.length > 50) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const itens: ItemCalc[] = c.itens.map((i: { id?: string; qtd?: number; preco?: number | null; personalizacao?: string }) => ({ id: typeof i.id === "string" ? i.id : undefined, qtd: Number(i.qtd) || 1, preco: i.preco ?? null, personalizacao: i.personalizacao ? String(i.personalizacao).slice(0, 80) : undefined }));
  try {
    const v = await calculaValores({ lojaId, itens, cep: typeof c.cep === "string" ? c.cep : null, freteServico: typeof c.frete_servico === "string" ? c.frete_servico : null, cupom: typeof c.cupom === "string" && c.cupom.trim() ? c.cupom : null });
    return Response.json(v);
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao calcular." }, { status: 500 });
  }
}
