import { cobraCartaoSyncPay, chaveCartaoSyncPay } from "@/lib/syncpay";
import { lojaDoUsuario, planoValido } from "../_loja";

export const maxDuration = 30;

/** Cobra a mensalidade no cartão com o token do formulário da Sync Pay. O valor vem do plano, nunca do navegador. */
export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Entre no painel para pagar." }, { status: 401 });
  if (!chaveCartaoSyncPay()) return Response.json({ erro: "O pagamento por cartão ainda não foi configurado." }, { status: 503 });
  const c = await request.json().catch(() => null);
  const token = String(c?.token ?? "");
  if (!planoValido(c?.plano)) return Response.json({ erro: "Plano inválido." }, { status: 400 });
  if (!/^(card_token|apple_pay_token)\.[\w.-]+$/.test(token)) return Response.json({ erro: "Token de pagamento inválido." }, { status: 400 });
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "0.0.0.0";
  try {
    const r = await cobraCartaoSyncPay({ lojaId: loja.id, nome: loja.nome, plano: c.plano, token, ip, userAgent: request.headers.get("user-agent") ?? "desconhecido", origem: new URL(request.url).origin });
    return Response.json(r);
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha no pagamento." }, { status: 502 });
  }
}
