import { confereSyncPay } from "@/lib/syncpay";

export const maxDuration = 20;

/**
 * Aviso da Sync Pay. O corpo só diz "olhe esta cobrança": o pagamento é sempre conferido na API deles
 * antes de renovar qualquer loja, então um aviso falso não faz nada.
 */
export async function POST(request: Request) {
  const c = await request.json().catch(() => null);
  const id = String(c?.id ?? c?.identifier ?? c?.reference_id ?? c?.data?.id ?? "");
  try {
    await confereSyncPay(id);
  } catch {
    return new Response("erro", { status: 500 }); // a Sync Pay tenta de novo
  }
  return new Response("ok");
}

export async function GET() {
  return new Response("ok");
}
