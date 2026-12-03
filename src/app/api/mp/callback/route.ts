import { clienteAdmin } from "@/lib/supabase/admin";
import { lojaDoState, trocaCodigo } from "@/lib/mercadopago";

/** Retorno do Mercado Pago depois que o lojista autoriza: guarda o token só no servidor. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const volta = (r: string) => Response.redirect(`${url.origin}/painel/configuracoes?mp=${r}`, 302);
  const code = url.searchParams.get("code");
  const lojaId = lojaDoState(url.searchParams.get("state") ?? "");
  if (!code || !lojaId) return volta("erro");
  try {
    const t = await trocaCodigo(code, `${url.origin}/api/mp/callback`);
    const db = clienteAdmin();
    const { error } = await db.from("lojas_mp").upsert({
      loja_id: lojaId,
      access_token: t.access_token,
      refresh_token: t.refresh_token ?? null,
      mp_user_id: t.user_id != null ? String(t.user_id) : null,
      expira_em: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
      atualizado_em: new Date().toISOString(),
    });
    if (error) return volta("erro");
    await db.from("lojas").update({ pagamentos_ativo: true }).eq("id", lojaId);
    return volta("ok");
  } catch {
    return volta("erro");
  }
}
