import { supabaseBrowser } from "@/lib/supabase/browser";

/** Pede para o catálogo do lojista ser atualizado agora. Nunca falha para quem chamou. */
export async function publicaAgora() {
  try {
    const { data } = await supabaseBrowser().auth.getSession();
    if (!data.session) return;
    await fetch("/api/revalidar", { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
  } catch {}
}
