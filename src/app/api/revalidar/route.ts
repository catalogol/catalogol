import { revalidatePath } from "next/cache";
import { clienteDoLojista } from "@/lib/supabase-token";

/** Faz o catálogo do lojista logado refletir as mudanças do painel na hora (sem esperar o cache de 1 minuto). */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: u } = await db.auth.getUser();
  if (!u.user) return Response.json({ erro: "Sessão inválida." }, { status: 401 });
  const { data: loja } = await db.from("lojas").select("slug").eq("dono_id", u.user.id).maybeSingle();
  if (!loja) return Response.json({ erro: "Sem loja." }, { status: 404 });
  revalidatePath(`/catalogo/${loja.slug}`, "layout");
  return Response.json({ ok: true });
}
