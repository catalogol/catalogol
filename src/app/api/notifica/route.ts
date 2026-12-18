import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista } from "@/lib/supabase-token";
import { enviaEmail, modeloEmail } from "@/lib/email";

export const maxDuration = 20;

const brl = (v: number | null) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
const JANELA_MS = 10 * 60 * 1000;

/** Avisa por e-mail: pedido novo (para o lojista) e mensagens de suporte (lojista → equipe, equipe → lojista). */
export async function POST(request: Request) {
  const corpo = await request.json().catch(() => null);
  const tipo = corpo?.tipo;
  const id = String(corpo?.id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  // O painel só existe no domínio principal: pedidos feitos em wesports.catalogol.com ou domínio próprio não podem apontar para lá.
  const origem = new URL(request.url);
  const base = /^(localhost|127\.0\.0\.1)$/.test(origem.hostname) || origem.hostname.endsWith(".vercel.app") ? origem.origin : "https://catalogol.com";
  let db;
  try {
    db = clienteAdmin();
  } catch {
    return Response.json({ ok: false, motivo: "sem service role" });
  }
  const desde = new Date(Date.now() - JANELA_MS).toISOString();

  const emailDoDono = async (donoId: string) => (await db.auth.admin.getUserById(donoId)).data.user?.email ?? "";

  if (tipo === "pedido") {
    // Marca como avisado de forma atômica: cada pedido gera no máximo um e-mail, e só nos primeiros minutos.
    const { data: p } = await db.from("pedidos").update({ notificado_em: new Date().toISOString() }).eq("id", id).is("notificado_em", null).gte("criado_em", desde).select("loja_id,itens,total,numero,cliente").maybeSingle();
    if (!p) return Response.json({ ok: false });
    const { data: loja } = await db.from("lojas").select("nome,dono_id,notificacoes").eq("id", p.loja_id).maybeSingle();
    if (!loja) return Response.json({ ok: false });
    if ((loja.notificacoes as { pedido?: boolean } | null)?.pedido === false) return Response.json({ ok: false, motivo: "desligado" });
    const itens = (p.itens as { qtd: number; nome: string; tamanho: string }[]).map((i) => `${i.qtd}x ${i.nome} (${i.tamanho})`);
    const c = p.cliente as { nome: string; whatsapp: string; cidade: string; uf: string } | null;
    const ok = await enviaEmail({
      para: await emailDoDono(loja.dono_id),
      assunto: `Novo pedido #${p.numero} na ${loja.nome}`,
      html: modeloEmail(`Novo pedido #${p.numero}`, [...itens, `Total dos produtos: ${brl(p.total)}`, ...(c ? [`Cliente: ${c.nome} · ${c.whatsapp}`, `Entrega: ${c.cidade}/${c.uf}`] : [])], { texto: "Ver pedidos", url: `${base}/painel/pedidos` }),
    });
    return Response.json({ ok });
  }

  if (tipo === "mensagem") {
    const usuario = clienteDoLojista(request);
    if (!usuario) return Response.json({ erro: "Faça login." }, { status: 401 });
    // Só quem enxerga a mensagem (dono da loja ou admin) pode disparar o aviso.
    const { data: visivel } = await usuario.from("chamado_mensagens").select("id").eq("id", id).maybeSingle();
    if (!visivel) return Response.json({ erro: "Sem acesso." }, { status: 403 });
    const { data: m } = await db.from("chamado_mensagens").update({ notificado_em: new Date().toISOString() }).eq("id", id).is("notificado_em", null).gte("criado_em", desde).select("autor,texto,chamado_id").maybeSingle();
    if (!m || m.autor === "nota") return Response.json({ ok: false });
    const { data: c } = await db.from("chamados").select("numero,motivo,loja_id").eq("id", m.chamado_id).maybeSingle();
    const { data: loja } = c ? await db.from("lojas").select("nome,dono_id,notificacoes").eq("id", c.loja_id).maybeSingle() : { data: null };
    if (!c || !loja) return Response.json({ ok: false });
    const trecho = m.texto.length > 300 ? m.texto.slice(0, 300) + "…" : m.texto;
    if (m.autor === "equipe") {
      if ((loja.notificacoes as { suporte?: boolean } | null)?.suporte === false) return Response.json({ ok: false, motivo: "desligado" });
      const ok = await enviaEmail({
        para: await emailDoDono(loja.dono_id),
        assunto: `A equipe respondeu seu chamado #${c.numero}`,
        html: modeloEmail(`Resposta no chamado #${c.numero}`, [c.motivo, trecho || "(imagem anexada)"], { texto: "Abrir o suporte", url: `${base}/painel/suporte` }),
      });
      return Response.json({ ok });
    }
    const ok = await enviaEmail({
      para: process.env.ADMIN_EMAIL ?? "",
      assunto: `Suporte: ${loja.nome} · chamado #${c.numero}`,
      html: modeloEmail(`${loja.nome} escreveu no chamado #${c.numero}`, [c.motivo, trecho || "(imagem anexada)"], { texto: "Responder", url: `${base}/admin/suporte` }),
    });
    return Response.json({ ok });
  }

  if (tipo === "comprovante") {
    const usuario = clienteDoLojista(request);
    if (!usuario) return Response.json({ erro: "Faça login." }, { status: 401 });
    // Só o dono da loja (ou o admin) enxerga o comprovante, então só ele pode disparar o aviso.
    const { data: visivel } = await usuario.from("comprovantes_pagamento").select("id").eq("id", id).maybeSingle();
    if (!visivel) return Response.json({ erro: "Sem acesso." }, { status: 403 });
    const { data: c } = await db.from("comprovantes_pagamento").update({ notificado_em: new Date().toISOString() }).eq("id", id).is("notificado_em", null).gte("criado_em", desde).select("plano,valor,loja_id").maybeSingle();
    if (!c) return Response.json({ ok: false });
    const { data: loja } = await db.from("lojas").select("nome").eq("id", c.loja_id).maybeSingle();
    const ok = await enviaEmail({
      para: process.env.ADMIN_EMAIL ?? "",
      assunto: `Comprovante de pagamento: ${loja?.nome ?? "loja"}`,
      html: modeloEmail(`${loja?.nome ?? "Uma loja"} enviou um comprovante`, [`Plano ${c.plano} · ${brl(Number(c.valor))}`, "Confira o pagamento e aprove para liberar a loja."], { texto: "Conferir comprovante", url: `${base}/admin` }),
    });
    return Response.json({ ok });
  }

  return Response.json({ erro: "Tipo inválido." }, { status: 400 });
}
