import { temPlataforma } from "@/lib/assinatura";
import { chaveCartaoSyncPay, temSyncPay } from "@/lib/syncpay";

/** O que a tela de assinatura pode oferecer agora (Pix automático e qual cartão). A chave pública pode ser exposta. */
export async function GET() {
  const spChave = chaveCartaoSyncPay();
  return Response.json({ pix: temSyncPay() || temPlataforma(), pixAuto: temSyncPay(), cartao: temPlataforma() ? "mp" : spChave ? "syncpay" : null, spChave: spChave || null }, { headers: { "Cache-Control": "no-store" } });
}
