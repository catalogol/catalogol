import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";
import { normalizaHandle, testaHandle } from "@/lib/infinitepay";

export const maxDuration = 25;

/** Liga a InfinitePay na loja: guarda a InfiniteTag e passa a usar a InfinitePay nos pagamentos online. */
export async function POST(request: Request) {
  const usuario = clienteDoLojista(request);
  const uid = usuario ? await idDoUsuario(request) : null;
  if (!usuario || !uid) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: loja } = await usuario.from("lojas").select("id").eq("dono_id", uid).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });
  const c = await request.json().catch(() => null);
  const handle = normalizaHandle(c?.handle);
  if (!handle) return Response.json({ erro: "Informe a sua InfiniteTag (a que aparece no app da InfinitePay, sem o $)." }, { status: 400 });
  const erro = await testaHandle(handle);
  if (erro) return Response.json({ erro }, { status: 400 });
  const { error } = await clienteAdmin().from("lojas").update({ infinitepay_handle: handle, pagamento_provedor: "infinitepay", pagamentos_ativo: true }).eq("id", loja.id);
  if (error) return Response.json({ erro: "Não consegui salvar. Tente de novo." }, { status: 500 });
  return Response.json({ ok: true, handle });
}
