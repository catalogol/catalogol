import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { cpfHash, cpfValido } from "@/lib/cpf";

/** Lojista que já tinha conta confirma o CPF para participar do Indique e Ganhe (1 conta por CPF). */
export async function POST(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const uid = await idDoUsuario(request);
  if (!uid) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const { data: loja } = await u.from("lojas").select("id,cpf_hash").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  if (loja.cpf_hash) return Response.json({ ok: true });
  const c = await request.json().catch(() => null);
  if (!cpfValido(String(c?.cpf ?? ""))) return Response.json({ erro: "CPF inválido. Confira os números." }, { status: 400 });
  const { error } = await clienteAdmin().from("lojas").update({ cpf_hash: cpfHash(String(c.cpf)) }).eq("id", loja.id);
  if (error) return Response.json({ erro: error.code === "23505" ? "Este CPF já está em outra conta do Catalogol." : error.message }, { status: error.code === "23505" ? 409 : 500 });
  return Response.json({ ok: true });
}
