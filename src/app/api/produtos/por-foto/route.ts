import { createHash } from "crypto";
import sharp from "sharp";
import { clienteDoLojista } from "@/lib/supabase-token";
import { sobeFoto } from "@/lib/r2";
import { leCamisaPorFoto, produtoDaLeitura } from "@/lib/foto-ia";
import { descricaoPadrao } from "@/lib/cadastro-foto";
import { CADASTRO_POR_FOTO } from "@/lib/recursos";

export const maxDuration = 60;

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const LIMITE = 4 * 1024 * 1024; // a Vercel aceita ~4,5 MB por requisição
const POR_DIA = 300;

/**
 * Cadastro por foto: recebe a foto de uma camisa, a IA identifica time, temporada e modelo,
 * e o produto é criado com o nome, o preço, a descrição e os tamanhos padrão da loja.
 */
export async function POST(request: Request) {
  if (!CADASTRO_POR_FOTO) return Response.json({ erro: "O cadastro por foto está desativado no momento." }, { status: 503 });
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: sessao } = await db.auth.getUser();
  if (!sessao.user) return Response.json({ erro: "Sessão inválida." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const arquivo = form?.get("arquivo");
  if (!(arquivo instanceof File)) return Response.json({ erro: "Envie a foto da camisa." }, { status: 400 });
  if (!TIPOS.includes(arquivo.type)) return Response.json({ erro: "Use uma imagem JPG, PNG ou WebP." }, { status: 400 });
  if (arquivo.size > LIMITE) return Response.json({ erro: "Imagem grande demais (máximo 4 MB)." }, { status: 400 });

  const { data: loja } = await db
    .from("lojas")
    .select("id,cadastro_preco,cadastro_descricao,cadastro_tamanhos")
    .eq("dono_id", sessao.user.id)
    .maybeSingle();
  if (!loja) return Response.json({ erro: "Crie sua loja primeiro." }, { status: 403 });
  const preco = Number(loja.cadastro_preco);
  if (!(preco > 0)) return Response.json({ erro: "Defina o preço padrão antes de enviar as fotos." }, { status: 400 });

  try {
    const original = Buffer.from(await arquivo.arrayBuffer());
    const idFoto = `foto:${createHash("sha1").update(original).digest("hex").slice(0, 20)}`;

    const { data: existente } = await db.from("produtos").select("id,nome").eq("loja_id", loja.id).eq("csv_id", idFoto).maybeSingle();
    if (existente) return Response.json({ produtoId: existente.id, nome: existente.nome, jaExistia: true });

    const desde = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { count } = await db.from("produtos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id).like("csv_id", "foto:%").gte("criado_em", desde);
    if ((count ?? 0) >= POR_DIA) return Response.json({ erro: `Limite de ${POR_DIA} cadastros por foto em 24 horas.` }, { status: 429 });

    const base = sharp(original, { failOn: "none" }).rotate();
    const paraIa = await base.clone().resize(1024, 1024, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 82 }).toBuffer();
    const leitura = await leCamisaPorFoto(paraIa);
    if (!leitura.ehCamisa) return Response.json({ erro: "Não parece uma foto de camisa. Envie uma foto da peça." }, { status: 422 });

    const p = produtoDaLeitura(leitura);
    const foto = await base.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
    const url = await sobeFoto(`${loja.id}/${idFoto.replace(":", "-")}-${Date.now().toString(36)}`, foto, "image/jpeg");

    const { data: produto, error } = await db
      .from("produtos")
      .insert({
        loja_id: loja.id,
        csv_id: idFoto,
        nome: p.nome,
        time_nome: p.time,
        temporada: p.temporada,
        modelo: p.modelo,
        categoria: p.categoria,
        tamanhos: loja.cadastro_tamanhos || null,
        preco,
        descricao: descricaoPadrao(loja.cadastro_descricao, p),
        // Sem time identificado a peça fica oculta até o lojista revisar, para não ir ao ar com nome errado.
        ativo: p.identificada,
      })
      .select("id")
      .single();
    if (error || !produto) throw new Error(error?.message ?? "Não foi possível criar o produto.");

    const { error: erroFoto } = await db.from("produto_fotos").insert({ produto_id: produto.id, loja_id: loja.id, url, ordem: 0 });
    if (erroFoto) {
      await db.from("produtos").delete().eq("id", produto.id);
      throw new Error(erroFoto.message);
    }
    return Response.json({ produtoId: produto.id, nome: p.nome, categoria: p.categoria, preco, url, revisar: !p.identificada, confianca: leitura.confianca });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao cadastrar a camisa." }, { status: 500 });
  }
}
