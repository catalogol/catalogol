import { z } from "zod";
import { clienteDoLojista } from "@/lib/supabase-token";
import { baixaFoto, leAlbum } from "@/lib/yupoo/scrape";
import { parseTitulo } from "@/lib/yupoo/parse-title";
import { sobeFoto } from "@/lib/r2";
import { ehFotoDeProduto } from "@/lib/yupoo/foto-valida";

export const maxDuration = 60;

const corpo = z.object({
  lojaId: z.string().uuid(),
  albumUrl: z.string().url(),
  capa: z.string().nullable().optional(),
  preco: z.number().positive().nullable().optional(),
});

export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const dados = corpo.safeParse(await request.json().catch(() => null));
  if (!dados.success) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const { lojaId, albumUrl, preco, capa } = dados.data;

  const { data: loja } = await db.from("lojas").select("id").eq("id", lojaId).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 403 });

  try {
    const album = await leAlbum(albumUrl, capa);
    if (album.fotos.length === 0) return Response.json({ erro: "Álbum sem fotos." }, { status: 422 });

    const { data: existente } = await db
      .from("produtos")
      .select("id")
      .eq("loja_id", lojaId)
      .eq("yupoo_album_id", album.id)
      .maybeSingle();
    if (existente) return Response.json({ ok: true, produtoId: existente.id, jaExistia: true });

    // Primeiro as fotos: se alguma falhar, nada é criado no banco.
    // Versão única no nome: as fotos têm cache de 1 ano, então reimportar não pode reusar o nome.
    const versao = Date.now().toString(36);
    const urls: string[] = [];
    // Só sobem fotos do produto: tabelas de medidas e artes de fundo branco do fornecedor ficam de fora.
    for (let i = 0; i < album.fotos.length; i++) {
      const { dados: buf, tipo } = await baixaFoto(album.fotos[i], albumUrl);
      if (!(await ehFotoDeProduto(buf))) continue;
      urls.push(await sobeFoto(`${lojaId}/${album.id}-${i + 1}-${versao}`, buf, tipo));
    }
    if (urls.length === 0) return Response.json({ erro: "Álbum sem fotos do produto (só tabela de medidas)." }, { status: 422 });

    const p = parseTitulo(album.titulo);
    const { data: produto, error } = await db
      .from("produtos")
      .insert({
        loja_id: lojaId,
        yupoo_album_id: album.id,
        titulo_original: p.tituloOriginal,
        nome: p.nome,
        time_nome: p.time,
        temporada: p.temporada,
        modelo: p.modelo,
        categoria: p.categoria,
        tamanhos: p.tamanhos,
        preco: preco ?? null,
      })
      .select("id")
      .single();
    if (error || !produto) throw new Error(error?.message ?? "Não foi possível criar o produto.");

    const { error: erroFotos } = await db
      .from("produto_fotos")
      .insert(urls.map((url, ordem) => ({ produto_id: produto.id, loja_id: lojaId, url, ordem })));
    if (erroFotos) {
      await db.from("produtos").delete().eq("id", produto.id);
      throw new Error(erroFotos.message);
    }

    return Response.json({ ok: true, produtoId: produto.id, nome: p.nome, fotos: urls.length, capaAchada: album.capaAchada });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha na importação." }, { status: 502 });
  }
}
