import { z } from "zod";
import { clienteDoLojista } from "@/lib/supabase-token";
import { importaProduto } from "@/lib/importa-produto";

export const maxDuration = 60;

const corpo = z.object({
  lojaId: z.string().uuid(),
  albumUrl: z.string().url(),
  capa: z.string().nullable().optional(),
  preco: z.number().positive().nullable().optional(),
  traduzir: z.boolean().optional(),
});

export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const dados = corpo.safeParse(await request.json().catch(() => null));
  if (!dados.success) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const { lojaId, albumUrl, preco, capa, traduzir } = dados.data;

  const { data: loja } = await db.from("lojas").select("id").eq("id", lojaId).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 403 });

  try {
    const r = await importaProduto(db, { lojaId, albumUrl, capa, preco, traduzir });
    return Response.json({ ok: true, produtoId: r.produtoId, nome: r.nome, fotos: r.fotos, capaAchada: r.capaAchada, ...(r.jaExistia ? { jaExistia: true } : {}) });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Falha na importação.";
    return Response.json({ erro: msg }, { status: msg.startsWith("Álbum sem fotos") ? 422 : 502 });
  }
}
