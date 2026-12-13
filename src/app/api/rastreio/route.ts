import { clienteAdmin } from "@/lib/supabase/admin";

export const maxDuration = 15;

/** Consulta pública de rastreio: o cliente informa o número do pedido e o WhatsApp usado na compra. */
export async function GET(request: Request) {
  const u = new URL(request.url);
  const slug = (u.searchParams.get("slug") ?? "").toLowerCase();
  const numero = Number(u.searchParams.get("n"));
  const tel = (u.searchParams.get("tel") ?? "").replace(/\D/g, "");
  if (!slug || !Number.isInteger(numero) || numero <= 0 || tel.length < 8) return Response.json({ erro: "Informe o número do pedido e o seu WhatsApp completo, com DDD." }, { status: 400 });
  const db = clienteAdmin();
  const { data: loja } = await db.from("lojas").select("id").eq("slug", slug).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  const { data: p } = await db.from("pedidos").select("numero,status,criado_em,cliente,itens,rastreio_codigo,rastreio_transportadora,enviado_em,pagamento_status").eq("loja_id", loja.id).eq("numero", numero).maybeSingle();
  const zap = String((p?.cliente as { whatsapp?: string } | null)?.whatsapp ?? "").replace(/\D/g, "");
  if (!p || !zap || zap.slice(-8) !== tel.slice(-8)) return Response.json({ erro: "Não encontramos esse pedido. Confira o número e o WhatsApp usado na compra." }, { status: 404 });
  const itens = (p.itens as { nome: string; tamanho: string; qtd: number }[]) ?? [];
  return Response.json({
    numero: p.numero, status: p.status, criado_em: p.criado_em, pago: p.pagamento_status === "approved" || p.status === "pago" || p.status === "atendido",
    codigo: p.rastreio_codigo, transportadora: p.rastreio_transportadora, enviado_em: p.enviado_em,
    itens: itens.map((i) => ({ nome: i.nome, tamanho: i.tamanho, qtd: i.qtd })),
  });
}
