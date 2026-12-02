import { timingSafeEqual } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { sincronizaTodas } from "@/lib/sync/motor";

export const maxDuration = 60;

/** Chamada por um agendador (Vercel Cron / GitHub Actions) com o segredo CRON_SECRET. */
async function trata(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return Response.json({ erro: "CRON_SECRET não configurado." }, { status: 503 });
  const enviado = Buffer.from(request.headers.get("authorization") ?? "");
  const esperado = Buffer.from(`Bearer ${segredo}`);
  if (enviado.length !== esperado.length || !timingSafeEqual(enviado, esperado)) return Response.json({ erro: "Não autorizado." }, { status: 401 });

  let admin;
  try {
    admin = clienteAdmin();
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Servidor sem configuração." }, { status: 503 });
  }
  const lojas = await sincronizaTodas(admin, 50_000);
  return Response.json({ ok: true, lojas });
}

export const GET = trata;
export const POST = trata;
