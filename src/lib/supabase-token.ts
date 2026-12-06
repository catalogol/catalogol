import { createClient } from "@supabase/supabase-js";

/** Cliente do Supabase que age como o lojista logado (as regras de acesso do banco continuam valendo). */
export function clienteDoLojista(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new Error("Faltam NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  return createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Id do usuário logado (valida o token no Supabase). */
export async function idDoUsuario(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const c = clienteDoLojista(request);
  if (!c) return null;
  const { data } = await c.auth.getUser(token);
  return data.user?.id ?? null;
}
