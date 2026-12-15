import { timingSafeEqual } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { confereAssinaturaSyncPay } from "@/lib/syncpay";

export const maxDuration = 60;

/** Rede de segurança diária: confere na Sync Pay as renovações do Pix Automático, caso algum aviso (webhook) tenha se perdido. */
async function trata(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return Response.json({ erro: "CRON_SECRET não configurado." }, { status: 503 });
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${segredo}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ erro: "Não autorizado." }, { status: 401 });
  const { data } = await clienteAdmin().from("assinatura_recorrente").select("mp_id").eq("provedor", "syncpay").in("status", ["pending", "authorized", "overdue"]).limit(300);
  let ok = 0, falhas = 0;
  for (const l of data ?? []) {
    try { await confereAssinaturaSyncPay(l.mp_id as string); ok++; } catch { falhas++; }
  }
  return Response.json({ ok, falhas });
}
export const GET = trata;
export const POST = trata;
