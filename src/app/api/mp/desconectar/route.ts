import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const usuario = clienteDoLojista(request);
  if (!usuario) return Response.json({ erro: "Faça login." }, { status: 401 });
  const uid = await idDoUsuario(request);
  if (!uid) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: loja } = await usuario.from("lojas").select("id,pagamento_provedor").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  const db = clienteAdmin();
  await db.from("lojas_mp").delete().eq("loja_id", loja.id);
  if (loja.pagamento_provedor !== "infinitepay") await db.from("lojas").update({ pagamentos_ativo: false }).eq("id", loja.id);
  return Response.json({ ok: true });
}
