import type { SupabaseClient } from "@supabase/supabase-js";

export type ItemFeed = {
  id: string | number;
  nome: string;
  imagem?: string;
  categoria?: string;
  tamanhos?: Record<string, number>;
  esgotado?: boolean;
  ativo?: boolean;
  custo?: number;
};

export type Forn = { feed_url: string; custos: Record<string, number>; tipo?: string | null; chave_env?: string | null };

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

/** API oficial de parceiro da Guigol: /estoque (tamanhos) + /produtos (nome, categoria, preço, imagem). A chave vem do ambiente. */
async function lerGuigolApi(base: string, chaveEnv: string): Promise<ItemFeed[]> {
  const chave = process.env[chaveEnv];
  if (!chave) throw new Error(`Falta configurar a chave do fornecedor no servidor (${chaveEnv}).`);
  const h = { "X-Api-Key": chave, accept: "application/json" };
  const get = async (caminho: string) => {
    const r = await fetch(`${base}${caminho}`, { headers: h, cache: "no-store" });
    if (r.status === 401 || r.status === 403) throw new Error("O fornecedor recusou a chave de acesso.");
    if (!r.ok) throw new Error(`A API do fornecedor respondeu ${r.status}.`);
    return r.json();
  };
  const est = (await get("/estoque")) as { produtos?: { id: number; nome: string; ativo?: boolean; tamanhos?: Record<string, number>; esgotado?: boolean }[] };
  const prods: Record<string, unknown>[] = [];
  for (let pg = 1, total = 1; pg <= total && pg <= 30; pg++) {
    const j = (await get(`/produtos?pagina=${pg}&por_pagina=100`)) as { produtos?: Record<string, unknown>[]; total_paginas?: number };
    prods.push(...(j.produtos ?? []));
    total = j.total_paginas || 1;
  }
  const info = new Map(prods.map((p) => [String(p.id), p]));
  if (!est.produtos?.length) throw new Error("A API do fornecedor devolveu o estoque vazio.");
  return est.produtos.map((e) => {
    const p = info.get(String(e.id)) as { categorias?: unknown; categoria?: unknown; preco?: number | string; preco_promocional?: number | string; imagem?: string } | undefined;
    const cats = p?.categorias;
    const categoria = Array.isArray(cats) ? cats.map((c) => (typeof c === "string" ? c : (c as { nome?: string })?.nome ?? "")).join(" ") : String(p?.categoria ?? cats ?? "");
    const custo = Number(p?.preco_promocional || p?.preco || 0);
    return { id: e.id, nome: e.nome, imagem: p?.imagem, categoria, tamanhos: e.tamanhos, esgotado: e.esgotado, ativo: e.ativo, custo: custo > 0 ? custo : undefined };
  });
}

export async function lerFeed(f: Forn): Promise<ItemFeed[]> {
  if (f.tipo === "guigol_api") return lerGuigolApi(f.feed_url, f.chave_env || "GUIGOL_API_KEY");
  const r = await fetch(f.feed_url, { headers: { accept: "application/json", "user-agent": "Catalogol/1.0 (+https://catalogol.com)" }, cache: "no-store" });
  if (!r.ok) throw new Error(`O site do fornecedor bloqueou a leitura (${r.status}).`);
  const j = (await r.json()) as { produtos?: ItemFeed[]; manutencao?: boolean };
  if (j.manutencao) throw new Error("Catálogo do fornecedor em manutenção.");
  if (!Array.isArray(j.produtos) || j.produtos.length === 0) throw new Error("Catálogo do fornecedor veio vazio.");
  return j.produtos;
}

type LojaForn = { id: string; fornecedor_id: string; forn_intervalo: number; forn_margem: number };

/** Sincroniza uma loja com o feed já lido: cria/atualiza produtos, estoque por tamanho e preço (sem mexer em preço manual). */
export async function sincronizaFornecedor(admin: SupabaseClient, loja: LojaForn, feed: ItemFeed[], forn: Forn): Promise<string> {
  const { data: atuais } = await admin.from("produtos").select("id,forn_ref,preco_manual").eq("loja_id", loja.id).not("forn_ref", "is", null);
  const mapa = new Map((atuais ?? []).map((p) => [p.forn_ref as string, p]));
  const vistos = new Set<string>();
  let novos = 0, atualizados = 0;

  for (const it of feed) {
    const ref = String(it.id);
    vistos.add(ref);
    const custo = it.custo ?? Number(forn.custos[chaveCusto(it)] ?? 0);
    const estoque: Record<string, number> = {};
    for (const [t, q] of Object.entries(it.tamanhos ?? {})) estoque[t] = Math.max(0, Number(q) || 0);
    const sem = it.ativo === false || it.esgotado || Object.values(estoque).every((q) => q === 0);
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
  const cache = new Map<string, { forn: Forn; feed: ItemFeed[] } | string>();
  for (const l of lojas ?? []) {
    if (Date.now() > fim) break;
    const fid = l.fornecedor_id as string;
    if (!cache.has(fid)) {
      const { data: f } = await admin.from("fornecedores").select("feed_url,custos,ativo,tipo,chave_env").eq("id", fid).maybeSingle();
      if (!f || !f.ativo) cache.set(fid, "Fornecedor inativo.");
      else try { cache.set(fid, { forn: f, feed: await lerFeed(f) }); } catch (e) { cache.set(fid, e instanceof Error ? e.message : "Falha no feed."); }
    }
    const c = cache.get(fid)!;
    if (typeof c === "string") { await admin.from("lojas").update({ forn_resumo: c }).eq("id", l.id); out.push({ loja: l.slug, resumo: c }); continue; }
    out.push({ loja: l.slug, resumo: await sincronizaFornecedor(admin, l as LojaForn, c.feed, c.forn) });
  }
  return out;
}
