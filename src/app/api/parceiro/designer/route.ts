import { randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { idDoUsuario } from "@/lib/supabase-token";
import { slugify, soDigitos } from "@/lib/format";

export const maxDuration = 20;
const senhaNova = () => randomBytes(9).toString("base64url");

/**
 * Web designer: monta a loja do cliente e depois entrega.
 * criar: conta do cliente (e-mail + senha provisória) + loja em desenvolvimento, ligada ao designer (a comissão cai nele quando o cliente assinar).
 * entrar: abre o painel da loja do cliente enquanto ela ainda não foi entregue.
 * entregar: encerra o desenvolvimento, gera a senha do cliente e tira o acesso do designer.
 */
export async function POST(request: Request) {
  const uid = await idDoUsuario(request);
  if (!uid) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const db = clienteAdmin();
  const { data: eu } = await db.from("lojas").select("id").eq("dono_id", uid).eq("parceiro_tipo", "webdesigner").maybeSingle();
  if (!eu) return Response.json({ erro: "Esta conta não é de web designer." }, { status: 403 });
  const c = await request.json().catch(() => null);

  if (c?.acao === "criar") {
    const nome = String(c.nome ?? "").trim();
    const slug = slugify(String(c.slug || nome));
    const email = String(c.email ?? "").trim().toLowerCase();
    if (nome.length < 2 || !slug) return Response.json({ erro: "Informe o nome da loja." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ erro: "Informe o e-mail do cliente (é com ele que o cliente vai entrar)." }, { status: 400 });
    const senha = senhaNova();
    const { data: criado, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
    if (error || !criado.user) return Response.json({ erro: /already|registered|exists/i.test(error?.message ?? "") ? "Já existe uma conta com este e-mail." : "Não consegui criar a conta do cliente." }, { status: 409 });
    const { data: loja, error: e2 } = await db.from("lojas").insert({
      dono_id: criado.user.id, nome, slug, whatsapp: soDigitos(String(c.whatsapp ?? "")) || null, plano: "mensal", ativa: false,
      em_desenvolvimento: true, designer_id: eu.id, indicado_por: eu.id,
    }).select("id,slug").single();
    if (e2 || !loja) {
      await db.auth.admin.deleteUser(criado.user.id);
      return Response.json({ erro: e2?.code === "23505" ? "Esse endereço já está em uso, escolha outro." : (e2?.message ?? "Não consegui criar a loja.") }, { status: 409 });
    }
    return Response.json({ ok: true, loja_id: loja.id, slug: loja.slug, email, senha });
  }

  const { data: loja } = await db.from("lojas").select("id,dono_id,designer_id,entregue_em,slug,nome").eq("id", String(c?.loja_id ?? "")).maybeSingle();
  if (!loja || loja.designer_id !== eu.id) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  if (loja.entregue_em) return Response.json({ erro: "Essa loja já foi entregue ao cliente. O acesso agora é só dele." }, { status: 409 });
  const { data: dono } = await db.auth.admin.getUserById(loja.dono_id);
  const email = dono.user?.email;
  if (!email) return Response.json({ erro: "A loja não tem e-mail de acesso." }, { status: 404 });

  if (c?.acao === "entrar") {
    const { data, error } = await db.auth.admin.generateLink({ type: "magiclink", email });
    const hash = data?.properties?.hashed_token;
    if (error || !hash) return Response.json({ erro: "Não consegui abrir o painel da loja." }, { status: 500 });
    return Response.json({ ok: true, token_hash: hash });
  }
  if (c?.acao === "entregar") {
    const senha = senhaNova();
    const { error } = await db.auth.admin.updateUserById(loja.dono_id, { password: senha, user_metadata: { ...(dono.user?.user_metadata ?? {}), trocar_senha: true } });
    if (error) return Response.json({ erro: "Não consegui gerar o acesso do cliente." }, { status: 500 });
    const { error: e2 } = await db.from("lojas").update({ em_desenvolvimento: false, entregue_em: new Date().toISOString() }).eq("id", loja.id);
    if (e2) return Response.json({ erro: "Não consegui concluir a entrega." }, { status: 500 });
    return Response.json({ ok: true, email, senha, slug: loja.slug, nome: loja.nome });
  }
  return Response.json({ erro: "Ação inválida." }, { status: 400 });
}
