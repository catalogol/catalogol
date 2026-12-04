import type { SupabaseClient } from "@supabase/supabase-js";
import { baixaFoto, leAlbum } from "@/lib/yupoo/scrape";
import { parseTitulo } from "@/lib/yupoo/parse-title";
import { sobeFoto } from "@/lib/r2";
import { ehFotoDeProduto } from "@/lib/yupoo/foto-valida";

export type ResultadoImportacao = { produtoId: string; nome: string; fotos: number; capaAchada: boolean; jaExistia: boolean };

/**
 * Importa um álbum do Yupoo como produto da loja (usado pelo importador manual e pela atualização automática).
 * É idempotente: se o álbum já foi importado, devolve o produto existente. Lança erro se algo falhar.
 */
export async function importaProduto(
  db: SupabaseClient,
  o: { lojaId: string; albumUrl: string; capa?: string | null; preco?: number | null; precoAntigo?: number | null; ciclo?: number; traduzir?: boolean },
): Promise<ResultadoImportacao> {
  const album = await leAlbum(o.albumUrl, o.capa);
  if (album.fotos.length === 0) throw new Error("Álbum sem fotos.");

  const { data: existente } = await db.from("produtos").select("id").eq("loja_id", o.lojaId).eq("yupoo_album_id", album.id).maybeSingle();
  if (existente) return { produtoId: existente.id, nome: album.titulo, fotos: 0, capaAchada: album.capaAchada, jaExistia: true };

  // Primeiro as fotos: se alguma falhar, nada é criado no banco.
  // Versão única no nome: as fotos têm cache de 1 ano, então reimportar não pode reusar o nome.
  // Só sobem fotos do produto: tabelas de medidas e artes de fundo branco do fornecedor ficam de fora.
  const versao = Date.now().toString(36);
  const urls: string[] = [];
  for (let i = 0; i < album.fotos.length; i++) {
    const { dados: buf, tipo } = await baixaFoto(album.fotos[i], o.albumUrl);
    if (!(await ehFotoDeProduto(buf))) continue;
    urls.push(await sobeFoto(`${o.lojaId}/${album.id}-${i + 1}-${versao}`, buf, tipo));
  }
  if (urls.length === 0) throw new Error("Álbum sem fotos do produto (só tabela de medidas).");

  const p = parseTitulo(album.titulo);
  const { data: produto, error } = await db
    .from("produtos")
    .insert({
      loja_id: o.lojaId,
      yupoo_album_id: album.id,
      titulo_original: p.tituloOriginal,
      // traduzir=false mantém o título do fornecedor (em inglês) como nome
      nome: o.traduzir === false ? p.tituloOriginal.replace(/\s+/g, " ").trim() : p.nome,
      time_nome: p.time,
      temporada: p.temporada,
      modelo: p.modelo,
      categoria: p.categoria,
      tamanhos: p.tamanhos,
      preco: o.preco ?? null,
      preco_antigo: o.precoAntigo ?? null,
      ...(o.ciclo != null ? { sync_ciclo: o.ciclo } : {}),
    })
    .select("id")
    .single();
  if (error || !produto) throw new Error(error?.message ?? "Não foi possível criar o produto.");

  const { error: erroFotos } = await db.from("produto_fotos").insert(urls.map((url, ordem) => ({ produto_id: produto.id, loja_id: o.lojaId, url, ordem })));
  if (erroFotos) {
    await db.from("produtos").delete().eq("id", produto.id);
    throw new Error(erroFotos.message);
  }
  return { produtoId: produto.id, nome: p.nome, fotos: urls.length, capaAchada: album.capaAchada, jaExistia: false };
}
