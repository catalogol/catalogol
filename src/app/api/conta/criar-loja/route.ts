import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista } from "@/lib/supabase-token";
import { criaLoja } from "@/lib/cria-loja";

export const maxDuration = 60;

/** Cria a loja de quem já tem conta (a loja fica aguardando o pagamento para ser liberada). */
export async function POST(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const { data: usuario } = await u.auth.getUser(request.headers.get("authorization")!.replace(/^Bearer\s+/i, ""));
  if (!usuario.user) return Response.json({ erro: "Entre na sua conta primeiro." }, { status: 401 });
  const r = await criaLoja(clienteAdmin(), usuario.user.id, await request.json().catch(() => null));
  return r.ok ? Response.json({ ok: true }) : Response.json({ erro: r.erro }, { status: r.status });
}
