import { clienteDoLojista } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";
import { normaliza } from "@/lib/fornecedor-api";

/** Liga a loja a UM fornecedor, pelo código do link de divulgação ou pelo nome exato. Nunca lista fornecedores. */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: s } = await db.auth.getUser();
  if (!s.user) return Response.json({ erro: "Faça login." }, { status: 401 });
  const c = (await request.json().catch(() => null)) as { codigo?: string; nome?: string } | null;
  const codigo = String(c?.codigo ?? "").trim().toLowerCase();
  const nome = normaliza(String(c?.nome ?? ""));
  if (!codigo && nome.length < 4) return Response.json({ erro: "Digite o nome completo do fornecedor." }, { status: 400 });
  const admin = clienteAdmin();
  const { data: loja } = await admin.from("lojas").select("id,fornecedor_id").eq("dono_id", s.user.id).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 403 });
  if (loja.fornecedor_id) return Response.json({ erro: "Sua loja já tem um fornecedor. Para trocar, fale com o suporte." }, { status: 409 });
  const q = admin.from("fornecedores").select("id,nome").eq("ativo", true);
  const { data: f } = await (codigo ? q.eq("codigo", codigo) : q.eq("nome_busca", nome)).maybeSingle();
  if (!f) return Response.json({ erro: "Fornecedor não encontrado. Confira o nome completo ou peça o link a ele." }, { status: 404 });
  await admin.from("lojas").update({ fornecedor_id: f.id, forn_proximo: null }).eq("id", loja.id);
  return Response.json({ ok: true, nome: f.nome });
}
