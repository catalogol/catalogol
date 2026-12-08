import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";

/** Loja e e-mail do lojista logado (a cobrança sempre é da loja dele, nunca de outra). */
export async function lojaDoUsuario(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return null;
  const uid = await idDoUsuario(request);
  if (!uid) return null;
  const { data } = await u.from("lojas").select("id,nome").eq("dono_id", uid).maybeSingle();
  if (!data) return null;
  const token = request.headers.get("authorization")!.replace(/^Bearer\s+/i, "");
  const { data: us } = await u.auth.getUser(token);
  return { id: data.id as string, nome: data.nome as string, email: us.user?.email ?? "" };
}
export const planoValido = (p: unknown): p is "mensal" | "anual" => p === "mensal" || p === "anual";
