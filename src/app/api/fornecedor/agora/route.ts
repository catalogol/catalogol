import { clienteDoLojista } from "@/lib/supabase-token";
import { clienteAdmin } from "@/lib/supabase/admin";
import { lerFeedCache, sincronizaFornecedor } from "@/lib/fornecedor-api";

export const maxDuration = 60;

/** "Atualizar agora": o lojista puxa o catálogo do fornecedor na hora. */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: s } = await db.auth.getUser();
  if (!s.user) return Response.json({ erro: "Faça login." }, { status: 401 });
  const admin = clienteAdmin();
  const { data: loja } = await admin.from("lojas").select("id,fornecedor_id,forn_intervalo,forn_margem,forn_preco_modo,ativa,em_desenvolvimento").eq("dono_id", s.user.id).maybeSingle();
  if (!loja?.fornecedor_id) return Response.json({ erro: "Conecte um fornecedor primeiro." }, { status: 400 });
  if (!loja.ativa && !loja.em_desenvolvimento) return Response.json({ erro: "Libere sua loja pagando a assinatura." }, { status: 402 });
  const { data: f } = await admin.from("fornecedores").select("feed_url,custos,tipo,chave_env").eq("id", loja.fornecedor_id).single();
  if (f?.tipo === "parceiro") return Response.json({ erro: "Seu fornecedor não tem integração de catálogo. Importe pelo Yupoo ou CSV." }, { status: 400 });
  try {
    const resumo = await sincronizaFornecedor(admin, loja, await lerFeedCache(admin, loja.fornecedor_id, f!), f!);
    return Response.json({ ok: true, resumo });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao ler o catálogo." }, { status: 502 });
  }
}
