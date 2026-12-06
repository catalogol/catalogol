import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { cotaFrete, type ConfigFrete } from "@/lib/frete";
import { PROVEDORES, servicosDe, type Provedor } from "@/lib/frete-servicos";

export const maxDuration = 20;

async function lojaDoUsuario(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return null;
  const uid = await idDoUsuario(request);
  if (!uid) return null;
  const { data } = await u.from("lojas").select("id").eq("dono_id", uid).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/** Configuração de frete da loja (sem devolver o token). */
export async function GET(request: Request) {
  const lojaId = await lojaDoUsuario(request);
  if (!lojaId) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const { data } = await clienteAdmin().from("lojas_frete").select("provedor,token,cep_origem,peso_g,altura_cm,largura_cm,comprimento_cm,servicos,gratis_acima,prazo_extra").eq("loja_id", lojaId).maybeSingle();
  if (!data) return Response.json({ config: null });
  const { token, ...resto } = data;
  return Response.json({ config: { ...resto, tem_token: !!token } });
}

/** Salva a configuração. O token só muda se um novo for enviado; antes de ligar, testa uma cotação de verdade. */
export async function POST(request: Request) {
  const lojaId = await lojaDoUsuario(request);
  if (!lojaId) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const c = await request.json().catch(() => null);
  const db = clienteAdmin();
  if (c?.remover) {
    await db.from("lojas_frete").delete().eq("loja_id", lojaId);
    const { data: fx } = await db.from("lojas_frete_fixo").select("ativo").eq("loja_id", lojaId).maybeSingle();
    await db.from("lojas").update({ frete_ativo: !!fx?.ativo }).eq("id", lojaId);
    return Response.json({ ok: true });
  }
  const num = (v: unknown, min: number, max: number, pad: number) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) && n >= min && n <= max ? n : pad; };
  const cep = String(c?.cep_origem ?? "").replace(/\D/g, "");
  if (cep.length !== 8) return Response.json({ erro: "Informe o CEP de origem (de onde você envia) com 8 números." }, { status: 400 });
  const { data: atualP } = await db.from("lojas_frete").select("provedor").eq("loja_id", lojaId).maybeSingle();
  const provedor: Provedor = c?.provedor === "melhorenvio" || c?.provedor === "superfrete" ? c.provedor : ((atualP?.provedor as Provedor) ?? "superfrete");
  const nomeP = PROVEDORES[provedor].nome;
  const servicos = (Array.isArray(c?.servicos) ? c.servicos : []).map(String).filter((s: string) => servicosDe(provedor).some((x) => x.id === s));
  if (!servicos.length) return Response.json({ erro: "Escolha ao menos uma transportadora." }, { status: 400 });
  const { data: atual } = await db.from("lojas_frete").select("token,provedor").eq("loja_id", lojaId).maybeSingle();
  // Trocar de plataforma exige um token novo (o antigo é de outra conta).
  const token = String(c?.token ?? "").trim() || (atual?.provedor === provedor ? atual?.token : "") || "";
  if (!token) return Response.json({ erro: `Cole o token do ${nomeP}.` }, { status: 400 });
  const gratis = c?.gratis_acima === "" || c?.gratis_acima == null ? null : num(c.gratis_acima, 0, 100000, 0) || null;
  const linha = {
    loja_id: lojaId, provedor, token, cep_origem: cep, servicos,
    peso_g: Math.round(num(c?.peso_g, 50, 30000, 300)),
    altura_cm: num(c?.altura_cm, 1, 100, 4), largura_cm: num(c?.largura_cm, 1, 100, 25), comprimento_cm: num(c?.comprimento_cm, 1, 100, 30),
    gratis_acima: gratis, prazo_extra: Math.round(num(c?.prazo_extra, 0, 30, 0)), atualizado_em: new Date().toISOString(),
  };
  try {
    await cotaFrete({ ...linha, gratis_acima: gratis } as ConfigFrete, "01310100", 1);
  } catch (e) {
    return Response.json({ erro: `Não consegui consultar o ${nomeP} com esses dados: ${e instanceof Error ? e.message : "erro desconhecido"}` }, { status: 400 });
  }
  const { error } = await db.from("lojas_frete").upsert(linha);
  if (error) return Response.json({ erro: error.message }, { status: 500 });
  await db.from("lojas").update({ frete_ativo: true }).eq("id", lojaId);
  return Response.json({ ok: true });
}
