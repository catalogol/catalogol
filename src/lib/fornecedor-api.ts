import { tamanhoEmPortugues } from "@/lib/tamanhos";
import { timeNoInicio } from "./times";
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
    const r = await fetch(`${base}${caminho}`, { headers: h, cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (r.status === 401 || r.status === 403) throw new Error("O fornecedor recusou a chave de acesso.");
    if (!r.ok) throw new Error(`A API do fornecedor respondeu ${r.status}.`);
    return r.json();
  };
  const est = (await get("/estoque")) as { produtos?: { id: number; nome: string; ativo?: boolean; tamanhos?: Record<string, number>; esgotado?: boolean }[] };
  type PagProd = { produtos?: Record<string, unknown>[]; total_paginas?: number };
  const p1 = (await get("/produtos?pagina=1&por_pagina=100")) as PagProd;
  const prods: Record<string, unknown>[] = [...(p1.produtos ?? [])];
  const total = Math.min(p1.total_paginas || 1, 30);
  // No máximo 3 páginas ao mesmo tempo: pedir tudo de uma vez já derrubou a API da Guigol.
  const paginas = Array.from({ length: Math.max(0, total - 1) }, (_, i) => i + 2);
  for (let i = 0; i < paginas.length; i += 3) {
    const lote = await Promise.all(paginas.slice(i, i + 3).map((n) => get(`/produtos?pagina=${n}&por_pagina=100`) as Promise<PagProd>));
    for (const j of lote) prods.push(...(j.produtos ?? []));
  }
  const info = new Map(prods.map((p) => [String(p.id), p]));
  if (!est.produtos?.length) throw new Error("A API do fornecedor devolveu o estoque vazio.");
  return est.produtos.filter((e) => !/caixa\s+misteriosa/i.test(e.nome)).map((e) => {
    const p = info.get(String(e.id)) as { categorias?: unknown; categoria?: unknown; preco?: number | string; preco_promocional?: number | string; imagem?: string } | undefined;
    const cats = p?.categorias;
    const categoria = Array.isArray(cats) ? cats.map((c) => (typeof c === "string" ? c : (c as { nome?: string })?.nome ?? "")).join(" ") : String(p?.categoria ?? cats ?? "");
    const custo = Number(p?.preco_promocional || p?.preco || 0);
    return { id: e.id, nome: e.nome, imagem: p?.imagem, categoria, tamanhos: e.tamanhos, esgotado: e.esgotado, ativo: e.ativo, custo: custo > 0 ? custo : undefined };
  });
}

const htmlParaTexto = (s: string) => s.replace(/&amp;/g, "&").replace(/&#8211;|&#8212;/g, "-").replace(/&#8217;|&#039;/g, "'").replace(/&quot;|&#8220;|&#8221;/g, '"').replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).trim();

/**
 * Fornecedor com WooCommerce (WordPress): lê produtos, variações (tamanho) e estoque pela API REST.
 * Usa uma chave só de leitura. As credenciais ficam só no servidor: <chave_env>_KEY e <chave_env>_SECRET.
 * Em fornecedores.feed_url vai o endereço do site (https://site.com.br).
 */
async function lerWooCommerce(site: string, prefixo: string, tabela: Record<string, number> = {}): Promise<ItemFeed[]> {
  const key = process.env[`${prefixo}_KEY`], secret = process.env[`${prefixo}_SECRET`];
  if (!key || !secret) throw new Error(`Falta configurar a chave do fornecedor no servidor (${prefixo}_KEY e ${prefixo}_SECRET).`);
  const raiz = site.replace(/\/+$/, "");
  // Sites com link permanente "simples" não têm /wp-json: a API fica em /index.php/wp-json.
  let base = `${raiz}/wp-json/wc/v3`;
  const basic = `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}`;
  const ua = "Mozilla/5.0 (compatible; Catalogol/1.0; +https://catalogol.com)";
  const pede = (url: string, h: Record<string, string>) => fetch(url, { headers: { accept: "application/json", "user-agent": ua, ...h }, cache: "no-store", redirect: "follow", signal: AbortSignal.timeout(25_000) });
  // Descobre uma vez, antes das chamadas em paralelo, qual caminho da API existe nesse site.
  const candidatos = [`${raiz}/wp-json/wc/v3`, `${raiz}/index.php/wp-json/wc/v3`, `${raiz}/?rest_route=/wc/v3`];
  let achou = false;
  for (const c of candidatos) {
    const t = c.includes("?rest_route=") ? `${c}/products&per_page=1` : `${c}/products?per_page=1`;
    const r = await pede(t, { authorization: basic });
    if (r.ok || r.status === 401 || r.status === 403) { base = c; achou = true; break; }
  }
  if (!achou) throw new Error(`A API do fornecedor respondeu 404 (nenhum caminho da API WooCommerce encontrado em ${raiz}).`);
  const get = async (caminho: string): Promise<{ dados: unknown; paginas: number }> => {
    const url = (c: string) => (base.includes("?rest_route=") ? `${base}${c.replace("?", "&")}` : `${base}${c}`);
    let r = await pede(url(caminho), { authorization: basic });
    // Alguns servidores descartam o cabeçalho Authorization: tenta com a chave na URL (HTTPS).
    if (r.status === 401) r = await pede(`${url(caminho)}${url(caminho).includes("?") ? "&" : "?"}consumer_key=${encodeURIComponent(key)}&consumer_secret=${encodeURIComponent(secret)}`, {});
    if (r.status === 401 || r.status === 403) throw new Error("O fornecedor recusou a chave de acesso.");
    if (!r.ok) throw new Error(`A API do fornecedor respondeu ${r.status} em ${caminho.split("?")[0]}.`);
    return { dados: await r.json(), paginas: Number(r.headers.get("x-wp-totalpages") || 1) };
  };
  type Wc = { id: number; name: string; type: string; status?: string; price?: string; stock_status?: string; manage_stock?: boolean | string; stock_quantity?: number | null; categories?: { name: string }[]; images?: { src: string }[] };
  type Var = { price?: string; stock_status?: string; manage_stock?: boolean | string; stock_quantity?: number | null; attributes?: { name: string; option: string }[] };
  const prods: Wc[] = [];
  const p1 = await get("/products?per_page=100&page=1&status=publish");
  prods.push(...(p1.dados as Wc[]));
  const resto = await Promise.all(Array.from({ length: Math.max(0, Math.min(p1.paginas, 30) - 1) }, (_, i) => get(`/products?per_page=100&page=${i + 2}&status=publish`)));
  for (const r of resto) prods.push(...(r.dados as Wc[]));
  if (!prods.length) throw new Error("O fornecedor devolveu o catálogo vazio.");
  // Sem controle de quantidade, "em estoque" vale uma quantidade simbólica (o fornecedor deve ativar o controle de estoque por variação).
  const SIMBOLICO = 5;
  const qtd = (x: { stock_status?: string; manage_stock?: boolean | string; stock_quantity?: number | null }) =>
    x.manage_stock === true ? Math.max(0, Number(x.stock_quantity) || 0) : x.stock_status === "instock" || x.stock_status === "onbackorder" ? SIMBOLICO : 0;
  const itens: ItemFeed[] = new Array(prods.length);
  const lote = 8;
  for (let i = 0; i < prods.length; i += lote) {
    await Promise.all(prods.slice(i, i + lote).map(async (p, k) => {
      const tamanhos: Record<string, number> = {};
      let custo = Number(p.price) || 0;
      if (p.type === "variable") {
        const vars = (await get(`/products/${p.id}/variations?per_page=100`)).dados as Var[];
        const precos = vars.map((v) => Number(v.price) || 0).filter((n) => n > 0);
        if (!custo && precos.length) custo = Math.min(...precos);
        for (const v of vars) {
          const a = v.attributes?.find((x) => /tamanho|size|tam\b/i.test(x.name)) ?? v.attributes?.[0];
          const t = a?.option ? htmlParaTexto(a.option) : "Único";
          tamanhos[t] = (tamanhos[t] ?? 0) + qtd(v);
        }
      } else {
        tamanhos["Único"] = qtd(p);
      }
      itens[i + k] = {
        id: p.id, nome: htmlParaTexto(p.name), imagem: p.images?.[0]?.src, tamanhos, ativo: p.status !== "private" && p.status !== "draft" && !(p.categories ?? []).some((c) => /caixa misteriosa/i.test(htmlParaTexto(c.name))),
        categoria: (p.categories ?? []).map((c) => htmlParaTexto(c.name)).join(" "), custo: custo > 0 ? (tabela[String(Math.round(custo))] ?? custo) : undefined,
      };
    }));
  }
  return itens;
}

export async function lerFeed(f: Forn): Promise<ItemFeed[]> {
  if (f.tipo === "woocommerce") return lerWooCommerce(f.feed_url, f.chave_env || "WOO_FORNECEDOR", ((f.custos as Record<string, unknown>)?.tabela ?? {}) as Record<string, number>);
  if (f.tipo === "guigol_api") return lerGuigolApi(f.feed_url, f.chave_env || "GUIGOL_API_KEY");
  const r = await fetch(f.feed_url, { headers: { accept: "application/json", "user-agent": "Catalogol/1.0 (+https://catalogol.com)" }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`O site do fornecedor bloqueou a leitura (${r.status}).`);
  const j = (await r.json()) as { produtos?: ItemFeed[]; manutencao?: boolean };
  if (j.manutencao) throw new Error("Catálogo do fornecedor em manutenção.");
  if (!Array.isArray(j.produtos) || j.produtos.length === 0) throw new Error("Catálogo do fornecedor veio vazio.");
  return j.produtos;
}

const MIN = 60_000;
/**
 * Lê o catálogo do fornecedor passando por uma cópia guardada no banco (fornecedor_feed_cache), compartilhada por todas as lojas.
 * - Cópia recente (maxIdadeMin): usa direto, sem chamar o fornecedor.
 * - Fornecedor fora do ar: usa a última cópia (até 48h) e só tenta de novo depois de 5 minutos, para não martelar a API.
 */
export async function lerFeedCache(admin: SupabaseClient, fornId: string, f: Forn, maxIdadeMin = 10): Promise<ItemFeed[]> {
  const { data: c } = await admin.from("fornecedor_feed_cache").select("feed,atualizado_em,erro,erro_em").eq("fornecedor_id", fornId).maybeSingle();
  const feed = Array.isArray(c?.feed) && c!.feed.length ? (c!.feed as ItemFeed[]) : null;
  const idade = c?.atualizado_em ? (Date.now() - new Date(c.atualizado_em as string).getTime()) / MIN : Infinity;
  if (feed && idade <= maxIdadeMin) return feed;
  const falhouHa = c?.erro_em ? (Date.now() - new Date(c.erro_em as string).getTime()) / MIN : Infinity;
  if (falhouHa < 5) { // acabou de falhar: não insiste
    if (feed && idade <= 48 * 60) return feed;
    throw new Error((c?.erro as string) || "O fornecedor está fora do ar. Tente de novo em alguns minutos.");
  }
  try {
    const novo = await lerFeed(f);
    await admin.from("fornecedor_feed_cache").upsert({ fornecedor_id: fornId, feed: novo, atualizado_em: new Date().toISOString(), erro: null, erro_em: null });
    return novo;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Falha ao ler o catálogo.";
    await admin.from("fornecedor_feed_cache").upsert({ fornecedor_id: fornId, feed: c?.feed ?? [], atualizado_em: c?.atualizado_em ?? new Date(0).toISOString(), erro: msg, erro_em: new Date().toISOString() });
    if (feed && idade <= 48 * 60) return feed;
    throw e;
  }
}

type LojaForn = { id: string; fornecedor_id: string; forn_intervalo: number; forn_margem: number; forn_preco_modo?: string | null };

/** Sincroniza uma loja com o feed já lido: cria/atualiza produtos, estoque por tamanho e preço (sem mexer em preço manual). */
export async function sincronizaFornecedor(admin: SupabaseClient, loja: LojaForn, feed: ItemFeed[], forn: Forn): Promise<string> {
  const { data: atuais } = await admin.from("produtos").select("id,forn_ref,preco_manual,time_nome").eq("loja_id", loja.id).not("forn_ref", "is", null);
  const mapa = new Map((atuais ?? []).map((p) => [p.forn_ref as string, p]));
  const manual = loja.forn_preco_modo === "manual"; // o lojista define todos os preços sozinho
  const vistos = new Set<string>();
  const novosRows: Record<string, unknown>[] = [];
  const fotos = new Map<string, string>();
  const updates: { id: string; upd: Record<string, unknown> }[] = [];
  for (const it of feed) {
    const ref = String(it.id);
    vistos.add(ref);
    const custo = it.custo ?? Number(forn.custos[chaveCusto(it)] ?? 0);
    const estoque: Record<string, number> = {};
    // A Guigol manda 2XL/3XL/4XL; a loja usa 2GG/3G/4G. Sem traduzir, esses tamanhos aparecem esgotados.
    for (const [t, q] of Object.entries(it.tamanhos ?? {})) { const k = tamanhoEmPortugues(t); estoque[k] = (estoque[k] ?? 0) + Math.max(0, Number(q) || 0); }
    const sem = it.ativo === false || it.esgotado || Object.values(estoque).every((q) => q === 0);
    const ex = mapa.get(ref);
    if (ex) {
      const upd: Record<string, unknown> = { estoque, rastrear_estoque: true, forn_custo: custo, ativo: !sem };
      if (!ex.preco_manual && !manual) upd.preco = custo + Number(loja.forn_margem);
      // Produto sem time (vindo de antes): descobre pelo nome, para aparecer em "Compre por Time" e nas Ligas. Não mexe em time já definido.
      if (!ex.time_nome) { const t = timeNoInicio(it.nome); if (t) upd.time_nome = t.nome; }
      updates.push({ id: ex.id as string, upd });
    } else {
      novosRows.push({
        loja_id: loja.id, forn_ref: ref, nome: it.nome, titulo_original: it.nome, categoria: it.categoria ?? null, time_nome: timeNoInicio(it.nome)?.nome ?? null,
        tamanhos: Object.keys(estoque).join(", ") || null, preco: manual ? null : custo + Number(loja.forn_margem), forn_custo: custo,
        estoque, rastrear_estoque: true, ativo: !sem,
      });
      const foto = urlAbs(forn.feed_url, it.imagem);
      if (foto) fotos.set(ref, foto);
    }
  }
  let novos = 0, erroBanco = "";
  const atualizados = updates.length;
  for (let i = 0; i < novosRows.length; i += 100) {
    const { data: criados, error } = await admin.from("produtos").insert(novosRows.slice(i, i + 100)).select("id,forn_ref");
    if (error) { erroBanco = error.message; continue; }
    novos += criados?.length ?? 0;
    const rows = (criados ?? []).filter((c) => fotos.has(c.forn_ref as string)).map((c) => ({ produto_id: c.id, loja_id: loja.id, url: fotos.get(c.forn_ref as string)!, ordem: 0 }));
    if (rows.length) await admin.from("produto_fotos").insert(rows);
  }
  for (let i = 0; i < updates.length; i += 25) await Promise.all(updates.slice(i, i + 25).map((u) => admin.from("produtos").update(u.upd).eq("id", u.id)));
  // Sumiu do catálogo do fornecedor: tira da vitrine (não apaga).
  const sumiram = [...mapa.entries()].filter(([ref]) => !vistos.has(ref)).map(([, p]) => p.id);
  if (sumiram.length) await admin.from("produtos").update({ ativo: false }).in("id", sumiram);

  const agora = new Date();
  await admin.from("lojas").update({
    forn_ultimo: agora.toISOString(),
    forn_proximo: new Date(agora.getTime() + loja.forn_intervalo * 3600_000).toISOString(),
    forn_resumo: erroBanco ? `Erro ao gravar produtos: ${erroBanco}` : `${novos} novos, ${atualizados} atualizados, ${sumiram.length} fora do catálogo`,
  }).eq("id", loja.id);
  return erroBanco ? `Erro ao gravar produtos: ${erroBanco}` : `${novos} novos, ${atualizados} atualizados, ${sumiram.length} fora`;
}

/** Roda todas as lojas vencidas. O feed de cada fornecedor é lido uma vez só por rodada. */
export async function sincronizaVencidas(admin: SupabaseClient, orcamentoMs: number): Promise<{ loja: string; resumo: string }[]> {
  const fim = Date.now() + orcamentoMs;
  const { data: lojas } = await admin.from("lojas").select("id,slug,fornecedor_id,forn_intervalo,forn_margem,forn_preco_modo,forn_proximo,ativa")
    .not("fornecedor_id", "is", null).eq("forn_auto", true).or("ativa.eq.true,forn_ultimo.is.null").or(`forn_proximo.is.null,forn_proximo.lte.${new Date().toISOString()}`).limit(200);
  const out: { loja: string; resumo: string }[] = [];
  const cache = new Map<string, { forn: Forn; feed: ItemFeed[] } | string>();
  for (const l of lojas ?? []) {
    if (Date.now() > fim) break;
    const fid = l.fornecedor_id as string;
    if (!cache.has(fid)) {
      const { data: f } = await admin.from("fornecedores").select("feed_url,custos,ativo,tipo,chave_env").eq("id", fid).maybeSingle();
      if (f?.tipo === "parceiro") cache.set(fid, "parceiro");
      else if (!f || !f.ativo) cache.set(fid, "Fornecedor inativo.");
      else try { cache.set(fid, { forn: f, feed: await lerFeedCache(admin, fid, f, 90) }); } catch (e) { cache.set(fid, e instanceof Error ? e.message : "Falha no feed."); }
    }
    const c = cache.get(fid)!;
    if (c === "parceiro") { await admin.from("lojas").update({ forn_proximo: new Date(Date.now() + 7 * 864e5).toISOString() }).eq("id", l.id); continue; }
    if (typeof c === "string") { await admin.from("lojas").update({ forn_resumo: c }).eq("id", l.id); out.push({ loja: l.slug, resumo: c }); continue; }
    out.push({ loja: l.slug, resumo: await sincronizaFornecedor(admin, l as LojaForn, c.feed, c.forn) });
  }
  return out;
}
