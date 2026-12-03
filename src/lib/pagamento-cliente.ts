import { clienteAdmin } from "@/lib/supabase/admin";
import { tokenDaLoja } from "@/lib/mercadopago";

const JANELA_MS = 60 * 60 * 1000;

export type PedidoPagavel = {
  id: string; numero: number | null; total: number | null; status: string; criado_em: string; loja_id: string;
  pagamento_id: string | null; pagamento_status: string | null; pagamento_meio: string | null;
  cliente: { nome?: string; email?: string | null } | null;
};

/** Pedido que o cliente (sem login) pode pagar: recente, com valor e de uma loja com Mercado Pago conectado. */
export async function pedidoPagavel(pedidoId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(pedidoId)) return { erro: "Dados inválidos.", status: 400 } as const;
  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,numero,total,status,criado_em,loja_id,pagamento_id,pagamento_status,pagamento_meio,cliente").eq("id", pedidoId).maybeSingle();
  if (!p) return { erro: "Pedido não encontrado.", status: 404 } as const;
  if (p.pagamento_status === "approved") return { erro: "Este pedido já foi pago.", status: 409 } as const;
  if (Date.now() - new Date(p.criado_em).getTime() > JANELA_MS) return { erro: "Este pedido expirou. Faça o pedido de novo.", status: 410 } as const;
  if (!(Number(p.total) > 0)) return { erro: "Este pedido não tem valor definido.", status: 400 } as const;
  const { data: loja } = await db.from("lojas").select("id,slug,nome,ativa").eq("id", p.loja_id).maybeSingle();
  if (!loja?.ativa) return { erro: "Loja indisponível.", status: 404 } as const;
  const token = await tokenDaLoja(loja.id);
  if (!token) return { erro: "Esta loja ainda não recebe pagamentos online.", status: 409 } as const;
  return { pedido: p as PedidoPagavel, loja, token, valor: Math.round(Number(p.total) * 100) / 100 } as const;
}

export const urlAviso = (origem: string, lojaId: string) => `${origem}/api/mp/webhook?loja=${lojaId}`;
