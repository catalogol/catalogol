import { timingSafeEqual } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { sincronizaVencidas } from "@/lib/fornecedor-api";

export const maxDuration = 60;

/** Chamada pelo agendador (a cada hora) com o segredo CRON_SECRET. Só roda as lojas cujo intervalo (2h, 12h ou 24h) venceu. */
async function trata(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return Response.json({ erro: "CRON_SECRET não configurado." }, { status: 503 });
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${segredo}`);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return Response.json({ erro: "Não autorizado." }, { status: 401 });
  const lojas = await sincronizaVencidas(clienteAdmin(), 50_000);
  return Response.json({ ok: true, lojas });
}
export const GET = trata;
export const POST = trata;
