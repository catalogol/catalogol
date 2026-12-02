import { createClient } from "@supabase/supabase-js";

/** Cliente com acesso total (service role). Só para rotinas do servidor, nunca para o navegador. */
export function clienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error("Falta a variável SUPABASE_SERVICE_ROLE_KEY no servidor.");
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
}
