/** Valor de um pedido com pagamento aprovado: o que o Mercado Pago confirmou, ou o total do pedido. */
type Linha = { total: number | null; desconto: number | null; frete_valor: number | null; valor_pago: number | null };

export const valorPedido = (p: Linha) => Number(p.valor_pago ?? Math.max(0, (p.total ?? 0) - Number(p.desconto ?? 0) + Number(p.frete_valor ?? 0)));

/** Soma tudo que a loja já faturou em pedidos pagos (Pix ou cartão aprovados). */
export async function faturamentoPago(db: { from: (t: string) => any }, lojaId: string): Promise<number> {
  const { data } = await db.from("pedidos").select("total,desconto,frete_valor,valor_pago").eq("loja_id", lojaId).eq("pagamento_status", "approved").limit(20000);
  return ((data as Linha[]) ?? []).reduce((s, p) => s + valorPedido(p), 0);
}
