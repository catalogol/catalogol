import { clienteAdmin } from "@/lib/supabase/admin";

export type Cupom = { id: string; codigo: string; tipo: "percentual" | "valor" | "frete"; valor: number; minimo: number; inicio: string | null; fim: string | null; limite_usos: number | null; ativo: boolean };
export type ResultadoCupom = { ok: true; codigo: string; tipo: Cupom["tipo"]; desconto: number; freteGratis: boolean; descricao: string } | { ok: false; erro: string };

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** Confere se o cupom vale para este pedido e calcula o desconto. Tudo no servidor. */
export async function aplicaCupom(lojaId: string, codigoBruto: string, subtotal: number, ignoraPedido?: string): Promise<ResultadoCupom> {
  const codigo = codigoBruto.trim().toUpperCase();
  if (!codigo) return { ok: false, erro: "Digite o código do cupom." };
  const db = clienteAdmin();
  const { data } = await db.from("cupons").select("*").eq("loja_id", lojaId).eq("codigo", codigo).maybeSingle();
  const c = data as Cupom | null;
  if (!c || !c.ativo) return { ok: false, erro: "Cupom inválido." };
  const agora = Date.now();
  if (c.inicio && new Date(c.inicio).getTime() > agora) return { ok: false, erro: "Este cupom ainda não começou." };
  if (c.fim && new Date(c.fim).getTime() < agora) return { ok: false, erro: "Este cupom expirou." };
  if (Number(c.minimo) > subtotal) return { ok: false, erro: `Este cupom vale para pedidos a partir de ${brl(Number(c.minimo))}.` };
  if (c.limite_usos != null) {
    let q = db.from("pedidos").select("id", { count: "exact", head: true }).eq("loja_id", lojaId).eq("cupom_codigo", codigo).not("status", "in", "(cancelado,perdido)");
    if (ignoraPedido) q = q.neq("id", ignoraPedido);
    const { count } = await q;
    if ((count ?? 0) >= c.limite_usos) return { ok: false, erro: "Este cupom já atingiu o limite de usos." };
  }
  const v = Number(c.valor);
  if (c.tipo === "frete") return { ok: true, codigo, tipo: c.tipo, desconto: 0, freteGratis: true, descricao: "Frete grátis" };
  const desconto = c.tipo === "percentual" ? Math.round(subtotal * Math.min(v, 100)) / 100 : Math.min(v, subtotal);
  return { ok: true, codigo, tipo: c.tipo, desconto: Math.round(desconto * 100) / 100, freteGratis: false, descricao: c.tipo === "percentual" ? `${v.toLocaleString("pt-BR")}% de desconto` : `${brl(v)} de desconto` };
}
