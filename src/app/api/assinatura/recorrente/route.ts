import { cancelaAssinaturaMp, confereAssinaturaMp, temPlataforma } from "@/lib/assinatura";
import { cancelaAssinaturaSyncPay, confereAssinaturaSyncPay } from "@/lib/syncpay";
import { clienteAdmin } from "@/lib/supabase/admin";
import { lojaDoUsuario } from "../_loja";

export const maxDuration = 20;

/** Situação da renovação automática no cartão da loja (confere no Mercado Pago, então pega cobrança atrasada também). */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const db = clienteAdmin();
  const { data } = await db.from("assinatura_recorrente").select("mp_id,plano,status,provedor").eq("loja_id", loja.id).maybeSingle();
  if (!data) return Response.json({ ativa: false });
  if (data.provedor === "syncpay") {
    const r = await confereAssinaturaSyncPay(data.mp_id).catch(() => null);
    return Response.json({ ativa: (r?.status ?? data.status) === "authorized", plano: data.plano, tipo: "pix" });
  }
  if (!temPlataforma()) return Response.json({ ativa: false });
  const r = await confereAssinaturaMp(data.mp_id).catch(() => null);
  const status = r?.status ?? data.status;
  return Response.json({ ativa: status === "authorized", plano: data.plano });
}

/** Cancela a renovação automática. A loja continua ativa até o fim do período já pago. */
export async function DELETE(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const db = clienteAdmin();
  const { data } = await db.from("assinatura_recorrente").select("mp_id,provedor").eq("loja_id", loja.id).maybeSingle();
  if (!data) return Response.json({ ativa: false });
  try {
    if (data.provedor === "syncpay") await cancelaAssinaturaSyncPay(data.mp_id);
    else await cancelaAssinaturaMp(data.mp_id);
    await db.from("assinatura_recorrente").update({ status: "cancelled", atualizado_em: new Date().toISOString() }).eq("loja_id", loja.id);
    return Response.json({ ativa: false });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao cancelar." }, { status: 502 });
  }
}
