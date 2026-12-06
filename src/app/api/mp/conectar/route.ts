import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { configMp, criaState } from "@/lib/mercadopago";

/** Devolve o endereço do Mercado Pago onde o lojista autoriza a conexão da conta dele. */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const uid = await idDoUsuario(request);
  if (!uid) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: loja } = await db.from("lojas").select("id").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  let id: string;
  try {
    id = configMp().id;
  } catch {
    return Response.json({ erro: "O Mercado Pago ainda não foi configurado na plataforma." }, { status: 503 });
  }
  const redirect = `${new URL(request.url).origin}/api/mp/callback`;
  const url = `https://auth.mercadopago.com.br/authorization?client_id=${id}&response_type=code&platform_id=mp&state=${encodeURIComponent(criaState(loja.id))}&redirect_uri=${encodeURIComponent(redirect)}`;
  return Response.json({ url });
}
