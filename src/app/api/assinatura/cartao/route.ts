import { cancelaAssinaturaMp, confereAssinaturaMp, criaAssinaturaMp, guardaAssinatura, temPlataforma } from "@/lib/assinatura";
import { clienteAdmin } from "@/lib/supabase/admin";
import { lojaDoUsuario, planoValido } from "../_loja";

export const maxDuration = 30;

/** Ativa a mensalidade recorrente no cartão com o token gerado no navegador. O valor vem sempre do plano, nunca do navegador. */
export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Entre no painel para pagar." }, { status: 401 });
  if (!temPlataforma()) return Response.json({ erro: "O pagamento automático ainda não foi configurado." }, { status: 503 });
  const c = await request.json().catch(() => null);
  const f = c?.formData;
  if (!planoValido(c?.plano)) return Response.json({ erro: "Plano inválido." }, { status: 400 });
  if (!f?.token || !f?.payment_method_id) return Response.json({ erro: "Dados do cartão incompletos." }, { status: 400 });
  try {
    {
      // Mensalidade no cartão é sempre recorrente: o Mercado Pago cobra agora e repete sozinho. Troca de plano substitui a assinatura antiga.
      const db = clienteAdmin();
      const { data: antiga } = await db.from("assinatura_recorrente").select("mp_id,status").eq("loja_id", loja.id).maybeSingle();
      const email = String(f.payer?.email || loja.email);
      const pre = await criaAssinaturaMp({ lojaId: loja.id, plano: c.plano, nome: loja.nome, email, cardToken: String(f.token), origem: new URL(request.url).origin });
      await guardaAssinatura(loja.id, c.plano, pre.id, pre.status);
      if (antiga && antiga.mp_id !== pre.id && antiga.status === "authorized") await cancelaAssinaturaMp(antiga.mp_id).catch(() => null);
      let r = await confereAssinaturaMp(pre.id);
      for (let i = 0; i < 3 && !r.pago && r.status === "authorized"; i++) { await new Promise((ok) => setTimeout(ok, 2500)); r = await confereAssinaturaMp(pre.id); }
      if (r.pago) return Response.json({ status: "approved", sub: pre.id });
      if (r.status === "authorized" || r.status === "pending") return Response.json({ status: "in_process", sub: pre.id });
      return Response.json({ status: "rejected", motivo: "O cartão foi recusado. Tente outro cartão ou pague por Pix." });
    }
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao processar o cartão." }, { status: 502 });
  }
}
