import { z } from "zod";
import { clienteDoLojista } from "@/lib/supabase-token";

const corpo = z.object({ lojaId: z.string().uuid() });

/** Ids de CSV já importados na loja (para pular na reimportação). */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const p = corpo.safeParse(await request.json().catch(() => null));
  if (!p.success) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const ids: string[] = [];
  for (let ini = 0; ; ini += 1000) {
    const { data } = await db.from("produtos").select("csv_id").eq("loja_id", p.data.lojaId).not("csv_id", "is", null).order("id").range(ini, ini + 999);
    for (const x of data ?? []) ids.push(x.csv_id as string);
    if (!data || data.length < 1000) break;
  }
  return Response.json({ ids });
}
