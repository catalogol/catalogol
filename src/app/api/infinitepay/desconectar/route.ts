import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const usuario = clienteDoLojista(request);
  const uid = usuario ? await idDoUsuario(request) : null;
  if (!usuario || !uid) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: loja } = await usuario.from("lojas").select("id,pagamento_provedor").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  await clienteAdmin().from("lojas").update({ infinitepay_handle: null, ...(loja.pagamento_provedor === "infinitepay" ? { pagamentos_ativo: false, pagamento_provedor: "mercadopago" } : {}) }).eq("id", loja.id);
  return Response.json({ ok: true });
}
