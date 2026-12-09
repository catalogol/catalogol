import { clienteAdmin } from "@/lib/supabase/admin";
import { tokenDaLoja } from "@/lib/mercadopago";
import { calculaValores } from "@/lib/valores";

const JANELA_MS = 60 * 60 * 1000;

export type PedidoPagavel = {
  id: string; numero: number | null; total: number | null; status: string; criado_em: string; loja_id: string;
  pagamento_id: string | null; pagamento_status: string | null; pagamento_meio: string | null;
  cliente: { nome?: string; email?: string | null } | null;
};

/** Pedido que o cliente (sem login) pode pagar: recente, com valor e de uma loja com Mercado Pago conectado. */
export async function pedidoPagavel(pedidoId: string, opcoes: { infinitepay?: boolean } = {}) {
  if (!/^[0-9a-f-]{36}$/i.test(pedidoId)) return { erro: "Dados inválidos.", status: 400 } as const;
  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,numero,itens,total,status,criado_em,loja_id,pagamento_id,pagamento_status,pagamento_meio,cliente,cupom_codigo,frete_servico").eq("id", pedidoId).maybeSingle();
  if (!p) return { erro: "Pedido não encontrado.", status: 404 } as const;
  if (p.pagamento_status === "approved") return { erro: "Este pedido já foi pago.", status: 409 } as const;
  if (Date.now() - new Date(p.criado_em).getTime() > JANELA_MS) return { erro: "Este pedido expirou. Faça o pedido de novo.", status: 410 } as const;
  const { data: loja } = await db.from("lojas").select("id,slug,nome,ativa,infinitepay_handle,pagamento_provedor").eq("id", p.loja_id).maybeSingle();
  if (!loja?.ativa) return { erro: "Loja indisponível.", status: 404 } as const;
  const handle = opcoes.infinitepay && loja.pagamento_provedor === "infinitepay" ? loja.infinitepay_handle : null;
  const token = handle ? "infinitepay" : await tokenDaLoja(loja.id);
  if (!token) return { erro: "Esta loja ainda não recebe pagamentos online.", status: 409 } as const;
  // O valor cobrado é sempre recalculado aqui (preço do banco, cupom e frete), nunca o que veio do navegador.
  const cli = p.cliente as { cep?: string } | null;
  let v;
  try {
    v = await calculaValores({ lojaId: loja.id, itens: p.itens as never, cep: cli?.cep, freteServico: p.frete_servico, cupom: p.cupom_codigo, ignoraPedido: p.id });
  } catch {
    return { erro: "Não consegui confirmar o valor do pedido.", status: 502 } as const;
  }
  if (p.cupom_codigo && v.cupom && !v.cupom.ok) return { erro: `${v.cupom.erro} Volte ao carrinho e refaça o pedido.`, status: 409 } as const;
  if (v.freteAtivo && !v.escolhido) return { erro: "A opção de frete deste pedido não está mais disponível. Volte ao carrinho e refaça o pedido.", status: 409 } as const;
  if (v.total == null || !(v.total > 0)) return { erro: "Este pedido não tem valor definido.", status: 400 } as const;
  await db.from("pedidos").update({ total: v.subtotal, desconto: v.desconto || null, frete_valor: v.frete, frete_nome: v.escolhido?.nome ?? null, frete_prazo: v.escolhido?.prazo ?? null }).eq("id", p.id);
  return { pedido: p as unknown as PedidoPagavel, loja, token, handle, valor: v.total } as const;
}

export const urlAviso = (origem: string, lojaId: string) => `${origem}/api/mp/webhook?loja=${lojaId}`;
