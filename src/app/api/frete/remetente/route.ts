import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { lerCpf } from "@/lib/cpf-cofre";

export const maxDuration = 20;

async function lojaDoUsuario(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return null;
  const uid = await idDoUsuario(request);
  if (!uid) return null;
  const { data } = await u.from("lojas").select("id,nome,whatsapp").eq("dono_id", uid).maybeSingle();
  return (data as { id: string; nome: string; whatsapp: string | null } | null) ?? null;
}

const CAMPOS = ["rem_nome", "rem_telefone", "rem_email", "rem_rua", "rem_numero", "rem_complemento", "rem_bairro", "rem_cidade", "rem_uf"] as const;

/** Dados de quem envia (aparecem na etiqueta). O CPF/CNPJ vem do cofre do cadastro e nunca volta para a tela. */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const { data } = await clienteAdmin().from("lojas_frete").select(`cep_origem,${CAMPOS.join(",")}`).eq("loja_id", loja.id).maybeSingle();
  if (!data) return Response.json({ remetente: null });
  const d = data as unknown as Record<string, string | null>;
  const doc = await lerCpf(loja.id);
  return Response.json({ remetente: { ...Object.fromEntries(CAMPOS.map((k) => [k, d[k] ?? ""])), cep: d.cep_origem ?? "", tem_documento: !!doc, nome_loja: loja.nome, whatsapp: loja.whatsapp ?? "" } });
}

export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const c = await request.json().catch(() => null);
  if (!c) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const t = (v: unknown, max = 80) => String(v ?? "").trim().slice(0, max);
  const uf = t(c.rem_uf, 2).toUpperCase();
  if (uf && !/^[A-Z]{2}$/.test(uf)) return Response.json({ erro: "UF inválida (use a sigla, ex.: RJ)." }, { status: 400 });
  const upd = {
    rem_nome: t(c.rem_nome), rem_telefone: t(c.rem_telefone, 20).replace(/[^\d+() -]/g, ""), rem_email: t(c.rem_email, 120),
    rem_rua: t(c.rem_rua), rem_numero: t(c.rem_numero, 12), rem_complemento: t(c.rem_complemento), rem_bairro: t(c.rem_bairro), rem_cidade: t(c.rem_cidade), rem_uf: uf,
  };
  const { data, error } = await clienteAdmin().from("lojas_frete").update(upd).eq("loja_id", loja.id).select("loja_id");
  if (error) return Response.json({ erro: "Não consegui salvar os dados do remetente." }, { status: 500 });
  if (!data?.length) return Response.json({ erro: "Conecte primeiro a SuperFrete ou o Melhor Envio (CEP de origem e token) e depois salve estes dados." }, { status: 400 });
  return Response.json({ ok: true });
}
