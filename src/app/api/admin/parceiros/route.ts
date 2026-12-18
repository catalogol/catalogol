import { randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { slugify, soDigitos } from "@/lib/format";

export const maxDuration = 20;

async function souAdmin(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return false;
  const { data } = await u.rpc("eh_admin");
  return data === true;
}
const senhaNova = () => randomBytes(9).toString("base64url");

/**
 * Parceiros (só o admin).
 * criar: cria a conta de acesso (e-mail + senha provisória) e a ficha do parceiro (fornecedor ou web designer) com a comissão combinada.
 * senha: gera nova senha provisória. pct: muda a comissão.
 */
export async function POST(request: Request) {
  if (!(await souAdmin(request))) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  const c = await request.json().catch(() => null);
  const db = clienteAdmin();

  if (c?.acao === "criar") {
    const tipo = c.tipo === "webdesigner" ? "webdesigner" : c.tipo === "fornecedor" ? "fornecedor" : null;
    const nome = String(c.nome ?? "").trim();
    const email = String(c.email ?? "").trim().toLowerCase();
    const pct = Number(String(c.pct ?? "").replace(",", "."));
    if (!tipo) return Response.json({ erro: "Escolha o tipo do parceiro." }, { status: 400 });
    if (nome.length < 2) return Response.json({ erro: "Informe o nome do parceiro." }, { status: 400 });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ erro: "Informe o e-mail de acesso do parceiro." }, { status: 400 });
    if (!Number.isFinite(pct) || pct <= 0 || pct > 90) return Response.json({ erro: "Informe a comissão (de 1 a 90%)." }, { status: 400 });
    const codigo = tipo === "fornecedor" && c.fornecedor ? String(c.fornecedor).toLowerCase() : "";
    let fornId: string | null = null;
    if (codigo) {
      const { data: f } = await db.from("fornecedores").select("id,loja_id,tipo").eq("codigo", codigo).eq("ativo", true).maybeSingle();
      if (!f || !["guigol_api", "woocommerce"].includes(f.tipo as string)) return Response.json({ erro: "Esse fornecedor não tem catálogo integrado." }, { status: 400 });
      if (f.loja_id) return Response.json({ erro: "Esse catálogo integrado já está ligado a outro parceiro." }, { status: 409 });
      fornId = f.id as string;
    }
    const senha = senhaNova();
    const { data: criado, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { trocar_senha: true } });
    if (error || !criado.user) return Response.json({ erro: /already|registered|exists/i.test(error?.message ?? "") ? "Já existe uma conta com este e-mail. Use outro e-mail para o acesso do parceiro." : "Não consegui criar o acesso do parceiro." }, { status: 409 });
    let slug = slugify(String(c.slug || nome)) || "parceiro";
    for (let i = 0; i < 4; i++) {
      const { data: ja } = await db.from("lojas").select("id").eq("slug", slug).maybeSingle();
      if (!ja) break;
      slug = `${slugify(nome) || "parceiro"}-${randomBytes(2).toString("hex")}`;
    }
    const { data: loja, error: e2 } = await db.from("lojas").insert({
      dono_id: criado.user.id, nome, slug, dono_nome: nome, whatsapp: soDigitos(String(c.whatsapp ?? "")) || null, plano: "mensal", ativa: false,
      conta_teste: true, so_parceiro: true, parceiro_tipo: tipo, indique_modo: "comissao", indique_pct: pct,
    }).select("id,slug").single();
    if (e2 || !loja) {
      await db.auth.admin.deleteUser(criado.user.id); // não deixa acesso sem ficha
      return Response.json({ erro: e2?.message ?? "Não consegui criar o parceiro." }, { status: 500 });
    }
    if (fornId) await db.from("fornecedores").update({ loja_id: loja.id }).eq("id", fornId);
    return Response.json({ ok: true, loja_id: loja.id, slug: loja.slug, email, senha, codigo: codigo || null });
  }

  const lojaId = String(c?.loja_id ?? "");
  const { data: loja } = await db.from("lojas").select("id,dono_id,parceiro_tipo,indique_modo").eq("id", lojaId).maybeSingle();
  if (!loja?.dono_id) return Response.json({ erro: "Parceiro não encontrado." }, { status: 404 });
  if (c?.acao === "pct") {
    const pct = Number(String(c.pct ?? "").replace(",", "."));
    if (!Number.isFinite(pct) || pct <= 0 || pct > 90) return Response.json({ erro: "Comissão de 1 a 90%." }, { status: 400 });
    const { error } = await db.from("lojas").update({ indique_pct: pct, indique_modo: "comissao" }).eq("id", loja.id);
    return error ? Response.json({ erro: "Não consegui salvar." }, { status: 500 }) : Response.json({ ok: true });
  }
  if (c?.acao === "senha") {
    const { data: dono } = await db.auth.admin.getUserById(loja.dono_id);
    const email = dono.user?.email;
    if (!email) return Response.json({ erro: "Sem e-mail de acesso." }, { status: 404 });
    const senha = senhaNova();
    const { error } = await db.auth.admin.updateUserById(loja.dono_id, { password: senha, user_metadata: { ...(dono.user?.user_metadata ?? {}), trocar_senha: true } });
    return error ? Response.json({ erro: "Não consegui gerar a senha." }, { status: 500 }) : Response.json({ ok: true, email, senha });
  }
  return Response.json({ erro: "Ação inválida." }, { status: 400 });
}
