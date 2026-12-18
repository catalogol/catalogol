import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { lerCpf } from "@/lib/cpf-cofre";
import { configFrete } from "@/lib/frete";
import { faltaRemetente, geraEtiqueta, type PedidoEtiqueta, type Remetente } from "@/lib/etiqueta";

export const maxDuration = 45;

/** Gera (e paga, no saldo da conta do próprio lojista) a etiqueta de UM pedido e devolve o link do PDF. */
export async function POST(request: Request) {
  const u = clienteDoLojista(request);
  const uid = await idDoUsuario(request);
  if (!u || !uid) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const { data: loja } = await u.from("lojas").select("id").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const corpo = await request.json().catch(() => null);
  const pedidoId = String(corpo?.pedido_id ?? "");
  if (!pedidoId) return Response.json({ erro: "Pedido inválido." }, { status: 400 });

  const db = clienteAdmin();
  const { data: p } = await db.from("pedidos").select("id,numero,itens,cliente,frete_servico,status,etiqueta_id,etiqueta_em,rastreio_codigo").eq("id", pedidoId).eq("loja_id", loja.id).maybeSingle();
  if (!p) return Response.json({ erro: "Pedido não encontrado." }, { status: 404 });
  if (p.status === "cancelado") return Response.json({ erro: "Esse pedido está cancelado." }, { status: 400 });
  if (!p.cliente || !p.frete_servico || !/^\d+$/.test(String(p.frete_servico))) return Response.json({ erro: "Esse pedido não tem frete calculado pela SuperFrete ou Melhor Envio (frete fixo ou combinado). Gere a etiqueta direto no site deles." }, { status: 400 });

  const cfg = await configFrete(loja.id);
  if (!cfg) return Response.json({ erro: "Conecte a SuperFrete ou o Melhor Envio na aba Frete." }, { status: 400 });
  const { data: f } = await db.from("lojas_frete").select("rem_nome,rem_telefone,rem_email,rem_rua,rem_numero,rem_complemento,rem_bairro,rem_cidade,rem_uf").eq("loja_id", loja.id).maybeSingle();
  const s = (v: unknown) => String(v ?? "");
  const rem: Remetente = { nome: s(f?.rem_nome), documento: (await lerCpf(loja.id)) ?? "", telefone: s(f?.rem_telefone), email: s(f?.rem_email), cep: s(cfg.cep_origem), rua: s(f?.rem_rua), numero: s(f?.rem_numero), complemento: s(f?.rem_complemento), bairro: s(f?.rem_bairro), cidade: s(f?.rem_cidade), uf: s(f?.rem_uf) };
  const falta = faltaRemetente(rem);
  if (falta.length) return Response.json({ erro: `Falta preencher os dados do remetente na aba Frete: ${falta.join(", ")}.`, remetente: true }, { status: 400 });

  const ped: PedidoEtiqueta = { frete_servico: String(p.frete_servico), itens: p.itens as PedidoEtiqueta["itens"], cliente: p.cliente as PedidoEtiqueta["cliente"], etiqueta_id: p.etiqueta_id as string | null, etiqueta_em: p.etiqueta_em as string | null };
  const salva = async (campos: Record<string, unknown>) => { await db.from("pedidos").update(campos).eq("id", p.id); };
  const depois = async (r: { id: string; rastreio: string | null; valor: number | null }) => {
    const campos: Record<string, unknown> = { etiqueta_id: r.id, etiqueta_provedor: cfg.provedor };
    if (!p.etiqueta_em) { campos.etiqueta_em = new Date().toISOString(); if (r.valor != null) campos.etiqueta_valor = r.valor; }
    if (r.rastreio && !p.rastreio_codigo) Object.assign(campos, { rastreio_codigo: r.rastreio, rastreio_transportadora: cfg.provedor === "melhorenvio" ? "Melhor Envio" : "SuperFrete", enviado_em: new Date().toISOString() });
    await salva(campos);
  };
  try {
    const r = await geraEtiqueta(cfg, rem, ped, (id) => salva({ etiqueta_id: id, etiqueta_provedor: cfg.provedor }));
    await depois(r);
    return Response.json({ ok: true, url: r.url, rastreio: r.rastreio, valor: r.valor });
  } catch (e) {
    const x = e as Error & { id?: string; valor?: number | null; rastreio?: string | null };
    if (x.id) await depois({ id: x.id, rastreio: x.rastreio ?? null, valor: x.valor ?? null }); // pagou mas o PDF falhou: registra para reimprimir sem cobrar de novo
    return Response.json({ erro: x.message || "Não consegui gerar a etiqueta." }, { status: 400 });
  }
}
