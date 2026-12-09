import { randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { slugify, soDigitos } from "@/lib/format";
import { lerFeed, sincronizaFornecedor } from "@/lib/fornecedor-api";

export const maxDuration = 30;

/** Só o administrador do Catalogol passa. */
async function souAdmin(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return false;
  const { data } = await u.rpc("eh_admin");
  return data === true;
}

const senhaNova = () => randomBytes(9).toString("base64url"); // 12 caracteres, sem símbolos difíceis

/** Liga a loja ao fornecedor (catálogo + estoque) e já puxa o catálogo. Só o servidor pode trocar o fornecedor. */
async function ligaFornecedor(db: ReturnType<typeof clienteAdmin>, lojaId: string, codigo: string): Promise<{ ok: true; resumo: string } | { ok: false; erro: string }> {
  const { data: f } = await db.from("fornecedores").select("id,feed_url,custos,tipo,chave_env").eq("codigo", codigo.toLowerCase()).eq("ativo", true).maybeSingle();
  if (!f) return { ok: false, erro: "Fornecedor não encontrado." };
  if (f.tipo === "parceiro") return { ok: false, erro: "Esse fornecedor não tem integração de catálogo." };
  const { error } = await db.from("lojas").update({ fornecedor_id: f.id }).eq("id", lojaId);
  if (error) return { ok: false, erro: "Não consegui ligar o fornecedor à loja." };
  const { data: loja } = await db.from("lojas").select("id,fornecedor_id,forn_intervalo,forn_margem,forn_preco_modo,ativa,em_desenvolvimento").eq("id", lojaId).single();
  try {
    const resumo = await sincronizaFornecedor(db, loja!, await lerFeed(f), f);
    return { ok: true, resumo };
  } catch (e) {
    return { ok: false, erro: "Fornecedor ligado, mas a primeira importação falhou: " + (e instanceof Error ? e.message : "erro") };
  }
}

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
    let forn_resumo: string | undefined;
    if (c.fornecedor) {
      const r = await ligaFornecedor(db, loja.id, String(c.fornecedor));
      if (!r.ok) return Response.json({ ok: true, loja_id: loja.id, slug, email, senha, aviso: r.erro });
      forn_resumo = r.resumo;
    }
    return Response.json({ ok: true, loja_id: loja.id, slug, email, senha, forn_resumo });
  }

  const lojaId = String(c?.loja_id ?? "");
  const { data: loja } = await db.from("lojas").select("id,slug,nome,dono_id,em_desenvolvimento").eq("id", lojaId).maybeSingle();
  if (!loja?.dono_id) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  // Excluir loja: só com o endereço da loja digitado como confirmação. Apagar a conta do dono leva junto a loja, produtos, pedidos e o resto (cascata).
  if (c?.acao === "excluir") {
    if (String(c.confirmacao ?? "").trim().toLowerCase() !== String(loja.slug).toLowerCase()) return Response.json({ erro: "O endereço digitado não confere. Nada foi excluído." }, { status: 400 });
    if ((await idDoUsuario(request)) === loja.dono_id) return Response.json({ erro: "Essa é a sua própria conta de administrador. Não dá para excluir por aqui." }, { status: 400 });
    const { error } = await db.auth.admin.deleteUser(loja.dono_id);
    if (error) {
      const { error: e2 } = await db.from("lojas").delete().eq("id", loja.id);
      if (e2) return Response.json({ erro: "Não consegui excluir a loja." }, { status: 500 });
    }
    return Response.json({ ok: true, nome: loja.nome });
  }
  const { data: dono } = await db.auth.admin.getUserById(loja.dono_id);
  const email = dono.user?.email;
  if (!email) return Response.json({ erro: "A loja não tem e-mail de acesso." }, { status: 404 });

  if (c?.acao === "fornecedor") {
    const r = await ligaFornecedor(db, loja.id, String(c.codigo ?? "guigol"));
    return r.ok ? Response.json({ ok: true, resumo: r.resumo }) : Response.json({ erro: r.erro }, { status: 502 });
  }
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
