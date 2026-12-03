import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista } from "@/lib/supabase-token";
import { cpfHash, cpfValido } from "@/lib/cpf";
import { slugify, soDigitos } from "@/lib/format";

export const maxDuration = 20;

/** Cria a loja do lojista (1 conta por CPF) e registra quem o indicou, se veio por um link de indicação. */
export async function POST(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const { data: usuario } = await u.auth.getUser(request.headers.get("authorization")!.replace(/^Bearer\s+/i, ""));
  if (!usuario.user) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const c = await request.json().catch(() => null);
  const nome = String(c?.nome ?? "").trim();
  const slug = slugify(String(c?.slug || nome));
  const whatsapp = soDigitos(String(c?.whatsapp ?? ""));
  if (nome.length < 2 || !slug || whatsapp.length < 10) return Response.json({ erro: "Preencha nome, endereço e WhatsApp com DDD." }, { status: 400 });
  if (!cpfValido(String(c?.cpf ?? ""))) return Response.json({ erro: "CPF inválido. Confira os números." }, { status: 400 });

  const db = clienteAdmin();
  const { data: ja } = await db.from("lojas").select("id").eq("dono_id", usuario.user.id).maybeSingle();
  if (ja) return Response.json({ erro: "Você já tem uma loja." }, { status: 409 });
  const hash = cpfHash(String(c.cpf));
  const { data: indicador } = c?.ref ? await db.from("lojas").select("id,cpf_hash").eq("slug", String(c.ref)).maybeSingle() : { data: null };
  // Indicação só vale com CPF diferente do de quem indicou (nada de indicar a si mesmo).
  const valida = indicador && indicador.cpf_hash && indicador.cpf_hash !== hash;

  const { data: loja, error } = await db.from("lojas").insert({ dono_id: usuario.user.id, nome, slug, whatsapp, cpf_hash: hash, indicado_por: valida ? indicador.id : null }).select("id").single();
  if (error) {
    if (error.code === "23505") return Response.json({ erro: /cpf/i.test(error.message) ? "Já existe uma conta com este CPF. Cada CPF pode ter apenas uma conta." : "Esse endereço já está em uso, escolha outro." }, { status: 409 });
    return Response.json({ erro: error.message }, { status: 500 });
  }
  if (valida) await db.from("indicacoes").insert({ indicador_id: indicador.id, indicado_id: loja.id });
  return Response.json({ ok: true });
}
