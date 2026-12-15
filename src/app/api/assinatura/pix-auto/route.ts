import { aderePixAutomatico, cancelaAssinaturaSyncPay, temSyncPay } from "@/lib/syncpay";
import { cpfValido, soNumeros } from "@/lib/cpf";
import { clienteAdmin } from "@/lib/supabase/admin";
import { guardaCpf, lerCpf } from "@/lib/cpf-cofre";
import { lojaDoUsuario, planoValido } from "../_loja";

export const maxDuration = 30;

/** CPF/CNPJ do cadastro da loja, para pré-preencher o formulário (só o próprio dono recebe). */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  return Response.json({ documento: (await lerCpf(loja.id).catch(() => null)) ?? null }, { headers: { "Cache-Control": "no-store" } });
}

/** Começa o Pix Automático: devolve o QR Code de autorização. A cobrança de cada ciclo é feita pela Sync Pay. */
export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Entre no painel para pagar." }, { status: 401 });
  if (!temSyncPay()) return Response.json({ erro: "O Pix Automático ainda não foi configurado." }, { status: 503 });
  const c = await request.json().catch(() => null);
  if (!planoValido(c?.plano)) return Response.json({ erro: "Plano inválido." }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(loja.email)) return Response.json({ erro: "Sua conta precisa de um e-mail válido." }, { status: 400 });
  const doc = soNumeros(String(c?.documento ?? ""));
  if (!(doc.length === 11 ? cpfValido(doc) : doc.length === 14)) return Response.json({ erro: "Informe um CPF ou CNPJ válido." }, { status: 400 });

  const db = clienteAdmin();
  const { data: atual } = await db.from("assinatura_recorrente").select("mp_id,provedor,status").eq("loja_id", loja.id).maybeSingle();
  if (atual?.status === "authorized") return Response.json({ erro: "Sua loja já tem renovação automática ativa. Cancele a atual antes de trocar." }, { status: 409 });
  if (atual?.provedor === "syncpay" && atual.status === "pending") await cancelaAssinaturaSyncPay(atual.mp_id as string).catch(() => {}); // autorização antiga que ninguém concluiu

  const { data: l } = await db.from("lojas").select("dono_nome").eq("id", loja.id).maybeSingle();
  try {
    const p = await aderePixAutomatico({ lojaId: loja.id, nome: (l?.dono_nome as string | null)?.trim() || loja.nome, email: loja.email, documento: doc, plano: c.plano });
    await guardaCpf(loja.id, doc).catch(() => {}); // da próxima vez já vem preenchido
    return Response.json({ ...p, status: "pending" });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao criar o Pix Automático." }, { status: 502 });
  }
}
