import type { SupabaseClient } from "@supabase/supabase-js";

export type ItemFeed = {
  id: string | number;
  nome: string;
  imagem?: string;
  categoria?: string;
  tamanhos?: Record<string, number>;
  esgotado?: boolean;
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const normaliza = semAcento;

/** Escolhe a faixa de custo pela categoria/nome do item do feed. */
export function chaveCusto(it: ItemFeed): string {
  const t = semAcento(`${it.categoria ?? ""} ${it.nome}`);
  if (/retro/.test(t)) return "retro";
  if (/jogador|player/.test(t)) return "jogador";
  if (/exclusiv|terceir|third|3o/.test(t)) return "exclusivas";
  return "principais";
}

function urlAbs(base: string, u?: string) {
  if (!u) return null;
  try { return new URL(u, base).toString(); } catch { return null; }
}

export async function lerFeed(url: string): Promise<ItemFeed[]> {
  const r = await fetch(url, { headers: { "user-agent": "Catalogol/1.0 (+https://catalogol.com)", accept: "application/json" }, cache: "no-store" });
  if (!r.ok) throw new Error(`Feed do fornecedor respondeu ${r.status}.`);
  const j = (await r.json()) as { produtos?: ItemFeed[]; manutencao?: boolean };
  if (j.manutencao) throw new Error("Feed do fornecedor em manutenção.");
  if (!Array.isArray(j.produtos) || j.produtos.length === 0) throw new Error("Feed do fornecedor veio vazio.");
  return j.produtos;
}

type LojaForn = { id: string; fornecedor_id: string; forn_intervalo: number; forn_margem: number };

/** Sincroniza uma loja com o feed já lido: cria/atualiza produtos, estoque por tamanho e preço (sem mexer em preço manual). */
export async function sincronizaFornecedor(admin: SupabaseClient, loja: LojaForn, feed: ItemFeed[], forn: { feed_url: string; custos: Record<string, number> }): Promise<string> {
  const { data: atuais } = await admin.from("produtos").select("id,forn_ref,preco_manual").eq("loja_id", loja.id).not("forn_ref", "is", null);
  const mapa = new Map((atuais ?? []).map((p) => [p.forn_ref as string, p]));
  const vistos = new Set<string>();
  let novos = 0, atualizados = 0;

  for (const it of feed) {
    const ref = String(it.id);
    vistos.add(ref);
    const custo = Number(forn.custos[chaveCusto(it)] ?? 0);
    const estoque: Record<string, number> = {};
    for (const [t, q] of Object.entries(it.tamanhos ?? {})) estoque[t] = Math.max(0, Number(q) || 0);
    const sem = it.esgotado || Object.values(estoque).every((q) => q === 0);
    const ex = mapa.get(ref);
    if (ex) {
      const upd: Record<string, unknown> = { estoque, rastrear_estoque: true, forn_custo: custo, ativo: !sem };
      if (!ex.preco_manual) upd.preco = custo + Number(loja.forn_margem);
      await admin.from("produtos").update(upd).eq("id", ex.id);
      atualizados++;
    } else {
      const { data: p, error } = await admin.from("produtos").insert({
        loja_id: loja.id, forn_ref: ref, nome: it.nome, titulo_original: it.nome, categoria: it.categoria ?? null,
        tamanhos: Object.keys(estoque).join(", ") || null, preco: custo + Number(loja.forn_margem), forn_custo: custo,
        estoque, rastrear_estoque: true, ativo: !sem,
      }).select("id").single();
      if (error || !p) continue;
      const foto = urlAbs(forn.feed_url, it.imagem);
      if (foto) await admin.from("produto_fotos").insert({ produto_id: p.id, loja_id: loja.id, url: foto, ordem: 0 });
      novos++;
    }
  }
  // Sumiu do catálogo do fornecedor: tira da vitrine (não apaga).
  const sumiram = [...mapa.entries()].filter(([ref]) => !vistos.has(ref)).map(([, p]) => p.id);
  if (sumiram.length) await admin.from("produtos").update({ ativo: false }).in("id", sumiram);

  const agora = new Date();
  await admin.from("lojas").update({
    forn_ultimo: agora.toISOString(),
    forn_proximo: new Date(agora.getTime() + loja.forn_intervalo * 3600_000).toISOString(),
    forn_resumo: `${novos} novos, ${atualizados} atualizados, ${sumiram.length} fora do catálogo`,
  }).eq("id", loja.id);
  return `${novos} novos, ${atualizados} atualizados, ${sumiram.length} fora`;
}

/** Roda todas as lojas vencidas. O feed de cada fornecedor é lido uma vez só por rodada. */
export async function sincronizaVencidas(admin: SupabaseClient, orcamentoMs: number): Promise<{ loja: string; resumo: string }[]> {
  const fim = Date.now() + orcamentoMs;
  const { data: lojas } = await admin.from("lojas").select("id,slug,fornecedor_id,forn_intervalo,forn_margem,forn_proximo,ativa")
    .not("fornecedor_id", "is", null).eq("ativa", true).or(`forn_proximo.is.null,forn_proximo.lte.${new Date().toISOString()}`).limit(200);
  const out: { loja: string; resumo: string }[] = [];
  const cache = new Map<string, { forn: { feed_url: string; custos: Record<string, number> }; feed: ItemFeed[] } | string>();
  for (const l of lojas ?? []) {
    if (Date.now() > fim) break;
    const fid = l.fornecedor_id as string;
    if (!cache.has(fid)) {
      const { data: f } = await admin.from("fornecedores").select("feed_url,custos,ativo").eq("id", fid).maybeSingle();
      if (!f || !f.ativo) cache.set(fid, "Fornecedor inativo.");
      else try { cache.set(fid, { forn: f, feed: await lerFeed(f.feed_url) }); } catch (e) { cache.set(fid, e instanceof Error ? e.message : "Falha no feed."); }
    }
    const c = cache.get(fid)!;
    if (typeof c === "string") { await admin.from("lojas").update({ forn_resumo: c }).eq("id", l.id); out.push({ loja: l.slug, resumo: c }); continue; }
    out.push({ loja: l.slug, resumo: await sincronizaFornecedor(admin, l as LojaForn, c.feed, c.forn) });
  }
  return out;
}
