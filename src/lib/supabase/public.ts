import { createClient } from "@supabase/supabase-js";

/** Leitura pública do catálogo (as regras do banco só liberam lojas e produtos ativos). */
export function supabasePublico() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
}
