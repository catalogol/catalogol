import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { adicionaDominio, ehRaiz, estadoDominio, normalizaDominio, removeDominio } from "@/lib/dominio";

export const maxDuration = 30;

async function lojaDoUsuario(request: Request) {
  const u = clienteDoLojista(request);
  if (!u) return null;
  const uid = await idDoUsuario(request);
  if (!uid) return null;
  const { data } = await u.from("lojas").select("id,slug,dominio_proprio,dominio_ok").eq("dono_id", uid).maybeSingle();
  return data as { id: string; slug: string; dominio_proprio: string | null; dominio_ok: boolean } | null;
}

const dnsDe = (d: string) => ehRaiz(d)
  ? [{ tipo: "A", nome: "@", valor: "76.76.21.21" }, { tipo: "CNAME", nome: "www", valor: "dominios.catalogol.com" }]
  : [{ tipo: "CNAME", nome: d.split(".")[0], valor: "dominios.catalogol.com" }];

/** Situação do domínio da loja. Consulta a Vercel e guarda se já está funcionando. */
export async function GET(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  if (!loja.dominio_proprio) return Response.json({ dominio: null });
  try {
    const e = await estadoDominio(loja.dominio_proprio);
    const ok = e.verificado && e.configurado;
    if (ok !== loja.dominio_ok) await clienteAdmin().from("lojas").update({ dominio_ok: ok }).eq("id", loja.id);
    return Response.json({ dominio: loja.dominio_proprio, ok, ...e, dns: dnsDe(loja.dominio_proprio) });
  } catch (e) {
    return Response.json({ dominio: loja.dominio_proprio, ok: loja.dominio_ok, erro: e instanceof Error ? e.message : "Erro ao consultar.", dns: dnsDe(loja.dominio_proprio) });
  }
}

/** Liga um domínio próprio à loja. */
export async function POST(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  const c = await request.json().catch(() => null);
  const dominio = normalizaDominio(String(c?.dominio ?? ""));
  if (!dominio) return Response.json({ erro: "Domínio inválido. Use algo como minhaloja.com.br ou www.minhaloja.com.br." }, { status: 400 });
  const db = clienteAdmin();
  const { data: outro } = await db.from("lojas").select("id").ilike("dominio_proprio", dominio).neq("id", loja.id).maybeSingle();
  if (outro) return Response.json({ erro: "Este domínio já está ligado a outra loja." }, { status: 409 });
  try {
    if (loja.dominio_proprio && loja.dominio_proprio !== dominio) {
      await removeDominio(loja.dominio_proprio);
      if (ehRaiz(loja.dominio_proprio)) await removeDominio(`www.${loja.dominio_proprio}`);
    }
    const e = await adicionaDominio(dominio);
    // Domínio raiz: o www também funciona e leva para o domínio principal.
    if (ehRaiz(dominio)) await adicionaDominio(`www.${dominio}`, dominio).catch(() => null);
    const { error } = await db.from("lojas").update({ dominio_proprio: dominio, dominio_ok: e.verificado && e.configurado }).eq("id", loja.id);
    if (error) return Response.json({ erro: error.message }, { status: 500 });
    return Response.json({ dominio, ok: e.verificado && e.configurado, ...e, dns: dnsDe(dominio) });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Erro ao ligar o domínio." }, { status: 500 });
  }
}

/** Desliga o domínio próprio (a loja continua em nomedaloja.catalogol.com). */
export async function DELETE(request: Request) {
  const loja = await lojaDoUsuario(request);
  if (!loja) return Response.json({ erro: "Sem acesso." }, { status: 401 });
  if (loja.dominio_proprio) {
    try {
      await removeDominio(loja.dominio_proprio);
      if (ehRaiz(loja.dominio_proprio)) await removeDominio(`www.${loja.dominio_proprio}`);
    } catch { /* segue: o importante é desligar na loja */ }
  }
  await clienteAdmin().from("lojas").update({ dominio_proprio: null, dominio_ok: false }).eq("id", loja.id);
  return Response.json({ ok: true });
}
