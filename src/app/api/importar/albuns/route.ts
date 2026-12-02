import { z } from "zod";
import { clienteDoLojista } from "@/lib/supabase-token";
import { listaAlbuns } from "@/lib/yupoo/scrape";
import { parseTitulo } from "@/lib/yupoo/parse-title";

export const maxDuration = 60;

const corpo = z.object({
  lojaId: z.string().uuid(),
  url: z.string().url(),
  pagina: z.number().int().min(1).default(1),
});

export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const dados = corpo.safeParse(await request.json().catch(() => null));
  if (!dados.success) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const { lojaId, url, pagina } = dados.data;

  const { data: loja } = await db.from("lojas").select("id").eq("id", lojaId).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 403 });

  try {
    const { albuns, temMais } = await listaAlbuns(url, pagina);
    const { data: jaTem } = await db.from("produtos").select("yupoo_album_id").eq("loja_id", lojaId);
    const importados = new Set((jaTem ?? []).map((p) => p.yupoo_album_id));
    return Response.json({
      temMais,
      albuns: albuns.map((a) => ({ ...a, jaImportado: importados.has(a.id), previa: parseTitulo(a.titulo) })),
    });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao ler o Yupoo." }, { status: 502 });
  }
}
