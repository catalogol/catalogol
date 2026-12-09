import { clienteAdmin } from "@/lib/supabase/admin";
import { lojaDoState, trocaCodigo } from "@/lib/mercadopago";

/** Retorno do Mercado Pago depois que o lojista autoriza: guarda o token só no servidor. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const volta = (r: string, motivo?: string) => Response.redirect(`${url.origin}/painel/configuracoes?mp=${r}${motivo ? `&motivo=${encodeURIComponent(motivo.slice(0, 160))}` : ""}`, 302);
  const code = url.searchParams.get("code");
  const lojaId = lojaDoState(url.searchParams.get("state") ?? "");
  if (!code) return volta("erro", `sem código (${url.searchParams.get("error_description") ?? url.searchParams.get("error") ?? "o Mercado Pago não enviou o código"})`);
  if (!lojaId) return volta("erro", "state inválido");
  try {
    const t = await trocaCodigo(code, `${url.origin}/api/mp/callback`);
    const db = clienteAdmin();
    const { error } = await db.from("lojas_mp").upsert({
      loja_id: lojaId,
      access_token: t.access_token,
      refresh_token: t.refresh_token ?? null,
      public_key: t.public_key ?? null,
      mp_user_id: t.user_id != null ? String(t.user_id) : null,
      expira_em: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null,
      atualizado_em: new Date().toISOString(),
    });
    if (error) return volta("erro", `banco: ${error.message}`);
    const { error: e2 } = await db.from("lojas").update({ pagamentos_ativo: true, pagamento_provedor: "mercadopago" }).eq("id", lojaId);
    if (e2) return volta("erro", `ativar: ${e2.message}`);
    return volta("ok");
  } catch (e) {
    console.error("Callback Mercado Pago falhou:", e);
    return volta("erro", e instanceof Error ? e.message : "falha desconhecida");
  }
}
