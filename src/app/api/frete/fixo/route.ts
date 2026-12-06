import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { REGIOES, TODAS_UFS, type Regra } from "@/lib/frete-fixo";

export const maxDuration = 20;

async function lojaDoUsuario(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return null;
  const uid = await idDoUsuario(request);
  if (!uid) return null;
  const { data } = await u.from("lojas").select("id").eq("dono_id", uid).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export async function GET(request: Request) {
  const lojaId = await lojaDoUsuario(request);
  if (!lojaId) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const { data } = await clienteAdmin().from("lojas_frete_fixo").select("ativo,nome,modo,valor_unico,prazo_unico,regioes,estados,gratis_acima").eq("loja_id", lojaId).maybeSingle();
  return Response.json({ config: data ?? null });
}

const dinheiro = (v: unknown): number | null => {
  if (v === "" || v == null) return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= 0 && n <= 10000 ? Math.round(n * 100) / 100 : null;
};
const dias = (v: unknown): number | null => {
  if (v === "" || v == null) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= 90 ? n : null;
};
function limpaRegra(r: unknown): Regra | null {
  if (!r || typeof r !== "object") return null;
  const x = r as Record<string, unknown>;
  return { ativo: x.ativo === false ? false : true, valor: dinheiro(x.valor), prazo: dias(x.prazo) };
}

export async function POST(request: Request) {
  const lojaId = await lojaDoUsuario(request);
  if (!lojaId) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const c = await request.json().catch(() => null);
  if (!c) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const db = clienteAdmin();

  const ativo = c.ativo !== false;
  const modo = c.modo === "regioes" ? "regioes" : "brasil";
  const valorUnico = dinheiro(c.valor_unico);
  if (ativo && modo === "brasil" && valorUnico == null) return Response.json({ erro: "Informe o valor do frete (use 0 para frete grátis)." }, { status: 400 });

  const regioes: Record<string, Regra> = {};
  for (const r of REGIOES) { const x = limpaRegra(c.regioes?.[r.id]); if (x) regioes[r.id] = x; }
  if (ativo && modo === "regioes" && !Object.values(regioes).some((r) => r.ativo !== false && r.valor != null)) return Response.json({ erro: "Informe o valor de pelo menos uma região." }, { status: 400 });
  const estados: Record<string, Regra> = {};
  for (const uf of TODAS_UFS) { const x = limpaRegra(c.estados?.[uf]); if (x && (x.ativo === false || x.valor != null || x.prazo != null)) estados[uf] = x; }

  const linha = {
    loja_id: lojaId, ativo, nome: String(c.nome ?? "").trim().slice(0, 40) || "Frete fixo", modo,
    valor_unico: valorUnico, prazo_unico: dias(c.prazo_unico), regioes, estados, gratis_acima: dinheiro(c.gratis_acima) || null,
    atualizado_em: new Date().toISOString(),
  };
  const { error } = await db.from("lojas_frete_fixo").upsert(linha);
  if (error) return Response.json({ erro: error.message }, { status: 500 });
  const { data: transp } = await db.from("lojas_frete").select("token").eq("loja_id", lojaId).maybeSingle();
  await db.from("lojas").update({ frete_ativo: ativo || !!transp?.token }).eq("id", lojaId);
  return Response.json({ ok: true });
}
