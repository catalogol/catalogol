import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { albumExiste, listaAlbuns } from "@/lib/yupoo/scrape";
import { ehArtigoEsportivo } from "@/lib/yupoo/classifica";
import { importaProduto } from "@/lib/importa-produto";
import { precosPorCategoria, remocaoSegura } from "./precos";

type LojaSync = {
  id: string;
  slug: string;
  sync_url: string;
  sync_escopo: "esportivo" | "tudo";
  sync_baseline: boolean;
  sync_ciclo: number;
  sync_pagina: number; // 0 = conferindo os que sumiram
};

const PAGINAS_POR_RODADA = 6;
const TRAVA_MIN = 10;
const em = <T,>(lista: T[], n: number) => Array.from({ length: Math.ceil(lista.length / n) }, (_, i) => lista.slice(i * n, i * n + n));

/**
 * Uma rodada de sincronização de uma loja, dentro do tempo `prazo` (ms desde 1970):
 *  1. lê páginas do Yupoo do fornecedor (a primeira sempre, para achar lançamentos, e um bloco rotativo do resto);
 *  2. o que é novo entra numa fila e é importado; o que sumiu é conferido um a um e escondido da loja;
 *  3. na primeira vez só "mapeia" o catálogo (o que já existe não é puxado), para só valer o que vier depois.
 */
export async function sincronizaLoja(admin: SupabaseClient, loja: LojaSync, prazo: number): Promise<string> {
  const agora = new Date();
  const limite = new Date(agora.getTime() - TRAVA_MIN * 60_000).toISOString();
  const { data: travada } = await admin
    .from("lojas")
    .update({ sync_trava: agora.toISOString() })
    .eq("id", loja.id)
    .or(`sync_trava.is.null,sync_trava.lt.${limite}`)
    .select("id");
  if (!travada || travada.length === 0) return "Já havia uma checagem em andamento.";

  let novos = 0, ocultos = 0, reativados = 0;
  const avisos: string[] = [];
  let { sync_baseline: baseline, sync_ciclo: ciclo, sync_pagina: pagina } = loja;
  let origem = "";
  try {
    origem = new URL(loja.sync_url).origin;

    if (pagina !== 0) {
      // ---- 1. leitura das páginas ----
      const inicio = Math.max(1, pagina);
      const paginas = inicio === 1 ? Array.from({ length: PAGINAS_POR_RODADA }, (_, i) => i + 1) : [1, ...Array.from({ length: PAGINAS_POR_RODADA }, (_, i) => inicio + i)];
      let proxima = inicio;
      let fim = false;
      for (const p of paginas) {
        if (Date.now() > prazo - 25_000) break;
        let albuns;
        try {
          ({ albuns } = await listaAlbuns(loja.sync_url, p));
        } catch (e) {
          avisos.push(`Não consegui ler o Yupoo (${e instanceof Error ? e.message : "erro"}). Tento de novo na próxima checagem.`);
          break;
        }
        if (albuns.length === 0) {
          if (p === 1) avisos.push("O Yupoo do fornecedor veio vazio. Nada foi alterado.");
          else fim = true;
          break;
        }
        const ids = albuns.map((a) => a.id);
        const [{ data: prods }, { data: conhec }] = await Promise.all([
          admin.from("produtos").select("yupoo_album_id,sync_removido").eq("loja_id", loja.id).in("yupoo_album_id", ids),
          admin.from("sync_conhecidos").select("album_id").eq("loja_id", loja.id).in("album_id", ids),
        ]);
        const temProduto = new Set((prods ?? []).map((x) => x.yupoo_album_id as string));
        const conhecido = new Set((conhec ?? []).map((x) => x.album_id as string));
        // marca como "visto neste ciclo" e traz de volta o que o fornecedor recolocou
        await admin.from("produtos").update({ sync_ciclo: ciclo }).eq("loja_id", loja.id).in("yupoo_album_id", ids);
        const voltaram = (prods ?? []).filter((x) => x.sync_removido).map((x) => x.yupoo_album_id as string);
        if (voltaram.length) {
          await admin.from("produtos").update({ ativo: true, sync_removido: false }).eq("loja_id", loja.id).in("yupoo_album_id", voltaram);
          reativados += voltaram.length;
        }
        const achados = albuns.filter((a) => !temProduto.has(a.id) && !conhecido.has(a.id));
        await admin.from("sync_conhecidos").upsert(ids.map((album_id) => ({ loja_id: loja.id, album_id })), { onConflict: "loja_id,album_id", ignoreDuplicates: true });
        if (baseline) {
          const entram = achados.filter((a) => loja.sync_escopo === "tudo" || ehArtigoEsportivo(a.titulo));
          if (entram.length) {
            await admin.from("sync_fila").upsert(entram.map((a) => ({ loja_id: loja.id, album_id: a.id, url: a.url, capa: a.capa })), { onConflict: "loja_id,album_id", ignoreDuplicates: true });
          }
        }
        if (p >= inicio) proxima = p + 1;
      }
      if (fim) {
        if (!baseline) baseline = true;
        pagina = 0; // próxima etapa: conferir o que sumiu
      } else {
        pagina = proxima;
      }
    }

    // ---- 2a. importa o que está na fila ----
    if (baseline) {
      const { data: fila } = await admin.from("sync_fila").select("album_id,url,capa,tentativas").eq("loja_id", loja.id).order("criado_em").limit(30);
      if (fila && fila.length && Date.now() < prazo - 15_000) {
        const { data: precos } = await admin.from("produtos").select("categoria,preco,preco_antigo").eq("loja_id", loja.id).not("preco", "is", null).limit(3000);
        const tabela = precosPorCategoria((precos ?? []) as { categoria: string | null; preco: number | null; preco_antigo: number | null }[]);
        for (const f of fila) {
          if (Date.now() > prazo - 15_000) break;
          try {
            const r = await importaProduto(admin, { lojaId: loja.id, albumUrl: f.url, capa: f.capa, ciclo });
            if (!r.jaExistia) {
              // preço dos novos = o preço que a loja já usa na mesma categoria
              const { data: p } = await admin.from("produtos").select("categoria").eq("id", r.produtoId).maybeSingle();
              const sugerido = p?.categoria ? tabela.get(p.categoria) : undefined;
              if (sugerido) await admin.from("produtos").update({ preco: sugerido.preco, preco_antigo: sugerido.preco_antigo }).eq("id", r.produtoId);
            }
            await admin.from("sync_fila").delete().eq("loja_id", loja.id).eq("album_id", f.album_id);
            if (!r.jaExistia) novos++;
          } catch (e) {
            if (f.tentativas + 1 >= 3) {
              await admin.from("sync_fila").delete().eq("loja_id", loja.id).eq("album_id", f.album_id);
              avisos.push(`Não consegui importar o álbum ${f.album_id}: ${e instanceof Error ? e.message : "erro"}`);
            } else {
              await admin.from("sync_fila").update({ tentativas: f.tentativas + 1 }).eq("loja_id", loja.id).eq("album_id", f.album_id);
            }
          }
        }
      }
    }

    // ---- 2b. confere o que sumiu do fornecedor ----
    if (pagina === 0 && Date.now() < prazo - 8_000) {
      const { data: sumidos } = await admin
        .from("produtos")
        .select("id,yupoo_album_id")
        .eq("loja_id", loja.id)
        .not("yupoo_album_id", "is", null)
        .eq("sync_removido", false)
        .neq("sync_ciclo", ciclo)
        .limit(40);
      if (!sumidos || sumidos.length === 0) {
        ciclo += 1;
        pagina = 1;
      } else {
        const { count: total } = await admin.from("produtos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).not("yupoo_album_id", "is", null);
        const { count: pendentes } = await admin.from("produtos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).not("yupoo_album_id", "is", null).eq("sync_removido", false).neq("sync_ciclo", ciclo);
        const seguro = remocaoSegura(pendentes ?? sumidos.length, total ?? 0);
        if (!seguro) avisos.push(`Por segurança, não escondi nada: ${pendentes} produtos pareciam ter sumido de uma vez do fornecedor.`);
        for (const grupo of em(sumidos, 5)) {
          if (Date.now() > prazo - 6_000) break;
          await Promise.all(
            grupo.map(async (s) => {
              const existe = seguro ? await albumExiste(origem, s.yupoo_album_id as string) : true;
              if (existe === false) {
                await admin.from("produtos").update({ ativo: false, sync_removido: true, sync_ciclo: ciclo }).eq("id", s.id);
                ocultos++;
              } else {
                await admin.from("produtos").update({ sync_ciclo: ciclo }).eq("id", s.id);
              }
            }),
          );
        }
      }
    }
  } catch (e) {
    avisos.push(e instanceof Error ? e.message : "Erro inesperado.");
  }

  const partes: string[] = [];
  if (!baseline) partes.push(`Fazendo a primeira leitura do catálogo do fornecedor (página ${Math.max(1, pagina)})`);
  else partes.push(`${novos} novo(s), ${ocultos} removido(s) do fornecedor${reativados ? `, ${reativados} de volta` : ""}`);
  const resumo = [...partes, ...avisos].join(". ");
  await admin
    .from("lojas")
    .update({ sync_baseline: baseline, sync_ciclo: ciclo, sync_pagina: pagina, sync_ultimo: new Date().toISOString(), sync_resumo: resumo.slice(0, 500), sync_trava: null })
    .eq("id", loja.id);
  if (novos + ocultos + reativados > 0) {
    try {
      revalidatePath(`/catalogo/${loja.slug}`);
    } catch {}
  }
  return resumo;
}

/** Roda as lojas com atualização automática ligada, a mais antiga primeiro, até acabar o tempo. */
export async function sincronizaTodas(admin: SupabaseClient, orcamentoMs: number): Promise<{ loja: string; resumo: string }[]> {
  const prazo = Date.now() + orcamentoMs;
  const { data: lojas } = await admin
    .from("lojas")
    .select("id,slug,sync_url,sync_escopo,sync_baseline,sync_ciclo,sync_pagina")
    .eq("sync_ativo", true)
    .not("sync_url", "is", null)
    .order("sync_ultimo", { ascending: true, nullsFirst: true })
    .limit(20);
  const saida: { loja: string; resumo: string }[] = [];
  for (const l of lojas ?? []) {
    if (Date.now() > prazo - 20_000) break;
    saida.push({ loja: l.slug, resumo: await sincronizaLoja(admin, l as LojaSync, prazo) });
  }
  return saida;
}
