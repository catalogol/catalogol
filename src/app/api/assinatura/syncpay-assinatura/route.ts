import { createHmac, timingSafeEqual } from "node:crypto";
import { confereAssinaturaSyncPay } from "@/lib/syncpay";

export const maxDuration = 20;

/**
 * Aviso da Sync Pay sobre assinaturas (cobrança paga, renovada, cancelada...). O corpo só diz de qual assinatura se trata:
 * tudo é conferido na API da Sync Pay antes de renovar ou cancelar qualquer coisa, então um aviso falso não faz nada.
 * Se SYNCPAY_WEBHOOK_SECRET estiver definido, a assinatura HMAC do aviso também é exigida.
 */
export async function POST(request: Request) {
  const bruto = await request.text();
  const segredo = process.env.SYNCPAY_WEBHOOK_SECRET;
  if (segredo) {
    const esperado = "sha256=" + createHmac("sha256", segredo).update(bruto).digest("hex");
    const veio = request.headers.get("x-webhook-signature") ?? "";
    if (veio.length !== esperado.length || !timingSafeEqual(Buffer.from(veio), Buffer.from(esperado))) return new Response("assinatura inválida", { status: 401 });
  }
  let c: { subscription?: { token?: string }; subscription_token?: string; data?: { subscription?: { token?: string } } } | null = null;
  try { c = JSON.parse(bruto); } catch { /* aviso de teste ou vazio */ }
  const sub = String(c?.subscription?.token ?? c?.subscription_token ?? c?.data?.subscription?.token ?? "");
  try {
    if (sub) await confereAssinaturaSyncPay(sub);
  } catch {
    return new Response("erro", { status: 500 }); // a Sync Pay tenta de novo
  }
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
