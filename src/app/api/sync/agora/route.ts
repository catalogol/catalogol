import { clienteDoLojista } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";
import { sincronizaLoja } from "@/lib/sync/motor";

export const maxDuration = 60;

/** "Atualizar agora": o lojista pede uma rodada da própria loja (só se a atualização automática estiver ligada). */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: sessao } = await db.auth.getUser();
  if (!sessao.user) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: loja } = await db
    .from("lojas")
    .select("id,slug,sync_ativo,sync_url,sync_escopo,sync_baseline,sync_ciclo,sync_pagina")
    .eq("dono_id", sessao.user.id)
    .maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 403 });
  if (!loja.sync_ativo || !loja.sync_url) return Response.json({ erro: "Ligue a atualização automática primeiro." }, { status: 400 });

  let admin;
  try {
    admin = clienteAdmin();
  } catch {
    return Response.json({ erro: "A atualização automática ainda não foi configurada no servidor." }, { status: 503 });
  }
  const resumo = await sincronizaLoja(admin, loja as Parameters<typeof sincronizaLoja>[1], Date.now() + 50_000);
  return Response.json({ ok: true, resumo });
}
