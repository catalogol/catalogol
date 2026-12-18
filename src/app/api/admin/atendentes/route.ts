import { randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";

export const maxDuration = 20;

async function souAdmin(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return false;
  const { data } = await u.rpc("eh_admin");
  return data === true;
}
const senhaNova = () => randomBytes(9).toString("base64url");

/** Atendentes do suporte (só o admin gerencia): listar, criar (e-mail + senha provisória), nova senha, ativar/desativar. */
export async function POST(request: Request) {
  if (!(await souAdmin(request))) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  const c = await request.json().catch(() => null);
  const db = clienteAdmin();

  if (c?.acao === "listar") {
    const { data } = await db.from("atendentes").select("user_id,nome,ativo,criado_em").order("criado_em");
    const lista = await Promise.all((data ?? []).map(async (a) => ({ ...a, email: (await db.auth.admin.getUserById(a.user_id as string)).data.user?.email ?? "" })));
    return Response.json({ ok: true, atendentes: lista });
  }
  if (c?.acao === "criar") {
    const nome = String(c.nome ?? "").trim();
    const email = String(c.email ?? "").trim().toLowerCase();
    if (nome.length < 2) return Response.json({ erro: "Informe o nome do atendente." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ erro: "Informe o e-mail de acesso do atendente." }, { status: 400 });
    const senha = senhaNova();
    const { data: criado, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
    if (error || !criado.user) return Response.json({ erro: /already|registered|exists/i.test(error?.message ?? "") ? "Já existe uma conta com este e-mail. Use outro e-mail para o atendente." : "Não consegui criar o acesso." }, { status: 409 });
    const { error: e2 } = await db.from("atendentes").insert({ user_id: criado.user.id, nome });
    if (e2) { await db.auth.admin.deleteUser(criado.user.id); return Response.json({ erro: "Não consegui cadastrar o atendente." }, { status: 500 }); }
    return Response.json({ ok: true, nome, email, senha });
  }
  const id = String(c?.user_id ?? "");
  const { data: a } = await db.from("atendentes").select("user_id").eq("user_id", id).maybeSingle();
  if (!a) return Response.json({ erro: "Atendente não encontrado." }, { status: 404 });
  if (c?.acao === "ativo") {
    const { error } = await db.from("atendentes").update({ ativo: c.ativo === true }).eq("user_id", id);
    return error ? Response.json({ erro: "Não consegui salvar." }, { status: 500 }) : Response.json({ ok: true });
  }
  if (c?.acao === "senha") {
    const { data: u } = await db.auth.admin.getUserById(id);
    const email = u.user?.email;
    if (!email) return Response.json({ erro: "Sem e-mail de acesso." }, { status: 404 });
    const senha = senhaNova();
    const { error } = await db.auth.admin.updateUserById(id, { password: senha, user_metadata: { ...(u.user?.user_metadata ?? {}), trocar_senha: true } });
    return error ? Response.json({ erro: "Não consegui gerar a senha." }, { status: 500 }) : Response.json({ ok: true, email, senha });
  }
  return Response.json({ erro: "Ação inválida." }, { status: 400 });
}
