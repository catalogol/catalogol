import type { SupabaseClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { lerFeedCache, sincronizaFornecedor } from "@/lib/fornecedor-api";
import { cpfHash, cpfValido } from "@/lib/cpf";
import { guardaCpf } from "@/lib/cpf-cofre";
import { slugify, soDigitos } from "@/lib/format";

export type DadosLoja = { dono_nome?: unknown; nome?: unknown; slug?: unknown; whatsapp?: unknown; cpf?: unknown; ref?: unknown; plano?: unknown; forn?: unknown };
type Resultado = { ok: true; lojaId: string } | { ok: false; status: number; erro: string };

/** Valida os dados da loja (sem tocar no banco). Devolve a mensagem de erro ou os dados limpos. */
export function validaLoja(c: DadosLoja | null): { erro: string } | { dono_nome: string; nome: string; slug: string; whatsapp: string; cpf: string; plano: "mensal" | "anual" } {
  const dono_nome = String(c?.dono_nome ?? "").trim().replace(/\s+/g, " ");
  const nome = String(c?.nome ?? "").trim();
  const slug = slugify(String(c?.slug || nome));
  const whatsapp = soDigitos(String(c?.whatsapp ?? ""));
  if (nome.length < 2 || !slug || whatsapp.length < 10) return { erro: "Preencha o nome da loja, o endereço e o WhatsApp com DDD." };
  if (dono_nome.length < 5 || !dono_nome.includes(" ")) return { erro: "Informe seu nome completo (nome e sobrenome)." };
  if (!cpfValido(String(c?.cpf ?? ""))) return { erro: "CPF inválido. Confira os números." };
  return { dono_nome, nome, slug, whatsapp, cpf: String(c?.cpf), plano: c?.plano === "anual" ? "anual" : "mensal" };
}

/**
 * Cria a loja do lojista (1 conta por CPF) e registra quem o indicou.
 * A loja nasce DESATIVADA: o acesso é liberado quando a primeira mensalidade é confirmada (admin → Renovar).
 */
export async function criaLoja(db: SupabaseClient, donoId: string, c: DadosLoja | null): Promise<Resultado> {
  const v = validaLoja(c);
  if ("erro" in v) return { ok: false, status: 400, erro: v.erro };
  const { data: ja } = await db.from("lojas").select("id").eq("dono_id", donoId).maybeSingle();
  if (ja) return { ok: false, status: 409, erro: "Você já tem uma loja." };
  const hash = cpfHash(v.cpf);
  const { data: indicador } = c?.ref ? await db.from("lojas").select("id,cpf_hash,fornecedor_id,indique_modo").eq("slug", String(c.ref)).maybeSingle() : { data: null };
  // Indicação só vale com CPF diferente do de quem indicou (nada de indicar a si mesmo).
  const valida = indicador && indicador.cpf_hash && indicador.cpf_hash !== hash;

  // Veio pelo link de divulgação de um fornecedor: a loja já nasce vinculada a ele.
  const codForn = String(c?.forn ?? "").trim().toLowerCase();
  let { data: forn } = codForn ? await db.from("fornecedores").select("id,loja_id").eq("codigo", codForn).eq("ativo", true).maybeSingle() : { data: null };
  // Link de indicação de um parceiro (lojista em modo comissão, definido só pelo admin) que já tem fornecedor: quem entra por ele nasce ligado ao mesmo fornecedor.
  if (!forn && valida && indicador.indique_modo === "comissao" && indicador.fornecedor_id) {
    const r = await db.from("fornecedores").select("id,loja_id").eq("id", indicador.fornecedor_id).eq("ativo", true).maybeSingle();
    forn = r.data;
  }

  // Link só com o código do fornecedor (/entrar?modo=criar&f=codigo): se o fornecedor tem uma loja parceira em modo comissão, a indicação (e a comissão) vai para ela.
  let indicadorId: string | null = valida ? (indicador.id as string) : null;
  let viaForn = false;
  if (!indicadorId && forn?.loja_id) {
    const { data: pl } = await db.from("lojas").select("id,cpf_hash,indique_modo").eq("id", forn.loja_id as string).maybeSingle();
    if (pl && pl.indique_modo === "comissao" && pl.cpf_hash && pl.cpf_hash !== hash) { indicadorId = pl.id as string; viaForn = true; }
  }

  const { data: loja, error } = await db
    .from("lojas")
    .insert({ fornecedor_id: forn?.id ?? null, dono_id: donoId, dono_nome: v.dono_nome, nome: v.nome, slug: v.slug, whatsapp: v.whatsapp, cpf_hash: hash, plano: v.plano, ativa: false, indicado_por: indicadorId })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, status: 409, erro: /cpf/i.test(error.message) ? "Já existe uma conta com este CPF. Cada CPF pode ter apenas uma conta." : "Esse endereço já está em uso, escolha outro." };
    return { ok: false, status: 500, erro: error.message };
  }
  await guardaCpf(loja.id, v.cpf).catch(() => {}); // criptografado, só o servidor lê
  if (valida) await db.from("indicacoes").insert({ indicador_id: indicador.id, indicado_id: loja.id });
  else if (viaForn && indicadorId) await db.from("indicacoes").insert({ indicador_id: indicadorId, indicado_id: loja.id });
  // Ligada a um fornecedor com catálogo: já puxa os produtos agora (em segundo plano), sem esperar o pagamento nem o ciclo automático.
  if (forn?.id) after(() => puxaCatalogo(db, loja.id, forn.id as string));
  return { ok: true, lojaId: loja.id };
}

/** Primeira carga dos produtos do fornecedor para uma loja nova. Se falhar, a rotina automática tenta de novo (forn_ultimo fica vazio). */
async function puxaCatalogo(db: SupabaseClient, lojaId: string, fornId: string) {
  try {
    const { data: f } = await db.from("fornecedores").select("feed_url,custos,tipo,chave_env,ativo").eq("id", fornId).maybeSingle();
    if (!f || !f.ativo || f.tipo === "parceiro") return;
    const { data: l } = await db.from("lojas").select("id,fornecedor_id,forn_intervalo,forn_margem,forn_preco_modo").eq("id", lojaId).single();
    if (!l) return;
    await sincronizaFornecedor(db, l, await lerFeedCache(db, fornId, f), f);
  } catch (e) {
    await db.from("lojas").update({ forn_resumo: `Primeira carga falhou: ${e instanceof Error ? e.message : "erro"}` }).eq("id", lojaId);
  }
}
