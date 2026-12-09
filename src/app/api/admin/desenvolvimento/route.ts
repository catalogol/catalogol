import { randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { slugify, soDigitos } from "@/lib/format";

export const maxDuration = 30;

/** Só o administrador do Catalogol passa. */
async function souAdmin(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return false;
  const { data } = await u.rpc("eh_admin");
  return data === true;
}

const senhaNova = () => randomBytes(9).toString("base64url"); // 12 caracteres, sem símbolos difíceis

/**
 * Sites feitos pelo admin para clientes.
 * criar: cria a conta do cliente (e-mail + senha provisória) e a loja em desenvolvimento (painel liberado sem pagar).
 * entrar: devolve um código para o admin entrar no painel do cliente, sem saber a senha.
 * senha: gera uma nova senha provisória para entregar ao cliente.
 */
export async function POST(request: Request) {
  if (!(await souAdmin(request))) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  const c = await request.json().catch(() => null);
  const db = clienteAdmin();

  if (c?.acao === "criar") {
    const nome = String(c.nome ?? "").trim();
    const slug = slugify(String(c.slug || nome));
    const email = String(c.email ?? "").trim().toLowerCase();
    const whatsapp = soDigitos(String(c.whatsapp ?? ""));
    if (nome.length < 2 || !slug) return Response.json({ erro: "Informe o nome da loja." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ erro: "Informe o e-mail do cliente (é com ele que ele vai entrar)." }, { status: 400 });
    const senha = senhaNova();
    const { data: criado, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
    if (error || !criado.user) return Response.json({ erro: /already|registered|exists/i.test(error?.message ?? "") ? "Já existe uma conta com este e-mail." : "Não consegui criar a conta do cliente." }, { status: 409 });
    const { data: loja, error: e2 } = await db.from("lojas").insert({ dono_id: criado.user.id, nome, slug, whatsapp: whatsapp || null, plano: "mensal", ativa: false, em_desenvolvimento: true }).select("id").single();
    if (e2) {
      await db.auth.admin.deleteUser(criado.user.id); // não deixa conta sem loja
      return Response.json({ erro: e2.code === "23505" ? "Esse endereço já está em uso, escolha outro." : e2.message }, { status: 409 });
    }
    return Response.json({ ok: true, loja_id: loja.id, slug, email, senha });
  }

  const lojaId = String(c?.loja_id ?? "");
  const { data: loja } = await db.from("lojas").select("id,dono_id,em_desenvolvimento").eq("id", lojaId).maybeSingle();
  if (!loja?.dono_id) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  const { data: dono } = await db.auth.admin.getUserById(loja.dono_id);
  const email = dono.user?.email;
  if (!email) return Response.json({ erro: "A loja não tem e-mail de acesso." }, { status: 404 });

  if (c?.acao === "entrar") {
    const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
    const hash = data?.properties?.hashed_token;
    if (error || !hash) return Response.json({ erro: "Não consegui abrir o painel do cliente." }, { status: 500 });
    return Response.json({ ok: true, token_hash: hash, nome: email });
  }
  if (c?.acao === "senha") {
    const senha = senhaNova();
    const { error } = await db.auth.admin.updateUserById(loja.dono_id, { password: senha, user_metadata: { ...(dono.user?.user_metadata ?? {}), trocar_senha: true } });
    if (error) return Response.json({ erro: "Não consegui gerar a senha." }, { status: 500 });
    return Response.json({ ok: true, email, senha });
  }
  return Response.json({ erro: "Ação inválida." }, { status: 400 });
}
