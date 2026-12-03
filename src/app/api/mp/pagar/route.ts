import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista } from "@/lib/supabase-token";
import { criaCobranca, tokenDaLoja, type PedidoCobranca } from "@/lib/mercadopago";

export const maxDuration = 20;
const JANELA_CLIENTE_MS = 60 * 60 * 1000;

/**
 * Cria o link de pagamento (Pix ou cartão) de um pedido.
 * - Cliente (sem login): só pedidos recém-criados e ainda não pagos; o valor vem sempre do banco.
 * - Lojista (com login): qualquer pedido da própria loja, podendo informar `valor` (ex.: produtos + frete).
 */
export async function POST(request: Request) {
  const corpo = await request.json().catch(() => null);
  const pedidoId = String(corpo?.pedido_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(pedidoId)) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,numero,itens,total,loja_id,criado_em,pagamento_status,cliente").eq("id", pedidoId).maybeSingle();
  if (!p) return Response.json({ erro: "Pedido não encontrado." }, { status: 404 });
  if (p.pagamento_status === "approved") return Response.json({ erro: "Este pedido já foi pago." }, { status: 409 });

  let valor: number | undefined;
  const usuario = clienteDoLojista(request);
  if (usuario) {
    const { data: dono } = await usuario.from("pedidos").select("id").eq("id", pedidoId).maybeSingle();
    if (!dono) return Response.json({ erro: "Sem acesso a este pedido." }, { status: 403 });
    if (corpo?.valor != null) {
      valor = Math.round(Number(corpo.valor) * 100) / 100;
      if (!(valor > 0) || valor > 100000) return Response.json({ erro: "Valor inválido." }, { status: 400 });
    }
  } else if (Date.now() - new Date(p.criado_em).getTime() > JANELA_CLIENTE_MS) {
    return Response.json({ erro: "Este pedido expirou. Faça o pedido de novo." }, { status: 410 });
  }

  const { data: loja } = await db.from("lojas").select("id,slug,nome,ativa").eq("id", p.loja_id).maybeSingle();
  if (!loja?.ativa) return Response.json({ erro: "Loja indisponível." }, { status: 404 });
  const token = await tokenDaLoja(loja.id);
  if (!token) return Response.json({ erro: "Esta loja ainda não recebe pagamentos online." }, { status: 409 });

  try {
    const c = p.cliente as { nome?: string; email?: string | null } | null;
    const link = await criaCobranca(token, p as PedidoCobranca, { origem: new URL(request.url).origin, slug: loja.slug, lojaId: loja.id, nomeLoja: loja.nome, valor, cliente: c ?? undefined });
    return Response.json({ url: link });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao criar a cobrança." }, { status: 502 });
  }
}
