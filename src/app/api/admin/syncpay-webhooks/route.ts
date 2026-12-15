import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { cadastraAvisosAssinatura } from "@/lib/syncpay";

export const maxDuration = 60;

/** Só o administrador do Catalogol passa. Cadastra de uma vez os avisos de assinatura (Pix Automático) na Sync Pay. */
export async function POST(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  const { data } = await u.rpc("eh_admin");
  if (data !== true) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  try {
    return Response.json({ resultado: await cadastraAvisosAssinatura(new URL(request.url).origin) });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha." }, { status: 502 });
  }
}
