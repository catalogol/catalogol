import { createHmac, timingSafeEqual } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";

const API = "https://api.mercadopago.com";

export function configMp() {
  const id = process.env.MP_CLIENT_ID;
  const segredo = process.env.MP_CLIENT_SECRET;
  if (!id || !segredo) throw new Error("Faltam MP_CLIENT_ID e MP_CLIENT_SECRET no servidor.");
  return { id, segredo };
}

/** "state" assinado do OAuth: garante que o retorno do Mercado Pago pertence à loja que iniciou a conexão. */
function assina(texto: string) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(texto).digest("hex").slice(0, 32);
}
export const criaState = (lojaId: string) => `${lojaId}.${assina(lojaId)}`;
export function lojaDoState(state: string): string | null {
  const [id, sig] = state.split(".");
  if (!id || !sig || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const esperado = Buffer.from(assina(id));
  const recebido = Buffer.from(sig);
  return esperado.length === recebido.length && timingSafeEqual(esperado, recebido) ? id : null;
}

type Tokens = { access_token: string; refresh_token?: string; public_key?: string; user_id?: number | string; expires_in?: number };

export async function trocaCodigo(code: string, redirectUri: string): Promise<Tokens> {
  const { id, segredo } = configMp();
  const r = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: id, client_secret: segredo, grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(d.message ?? "O Mercado Pago recusou a conexão.");
  return d;
}

/** Token válido da loja (renova sozinho quando está perto de vencer). Null se a loja não conectou. */
export async function tokenDaLoja(lojaId: string): Promise<string | null> {
  const db = clienteAdmin();
  const { data } = await db.from("lojas_mp").select("access_token,refresh_token,expira_em").eq("loja_id", lojaId).maybeSingle();
  if (!data) return null;
  const venceEm = data.expira_em ? new Date(data.expira_em).getTime() : Infinity;
  if (venceEm - Date.now() > 7 * 864e5 || !data.refresh_token) return data.access_token;
  try {
    const { id, segredo } = configMp();
    const r = await fetch(`${API}/oauth/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ client_id: id, client_secret: segredo, grant_type: "refresh_token", refresh_token: data.refresh_token }),
    });
    const d: Tokens = await r.json();
    if (!r.ok || !d.access_token) return data.access_token;
    await db.from("lojas_mp").update({ access_token: d.access_token, refresh_token: d.refresh_token ?? data.refresh_token, expira_em: d.expires_in ? new Date(Date.now() + d.expires_in * 1000).toISOString() : null, atualizado_em: new Date().toISOString() }).eq("loja_id", lojaId);
    return d.access_token;
  } catch {
    return data.access_token;
  }
}

export type PedidoCobranca = { id: string; numero: number | null; itens: { nome: string; tamanho: string; qtd: number; preco: number | null }[]; total: number | null };

/** Cria a cobrança (Checkout Pro via API de Orders) só com Pix e cartão de crédito. `valor` substitui o total (ex.: com frete). */
export async function criaCobranca(token: string, p: PedidoCobranca, opts: { origem: string; slug: string; lojaId: string; nomeLoja: string; valor?: number; cliente?: { nome?: string; email?: string | null } }) {
  const valor = opts.valor ?? p.total;
  if (valor == null || !(valor > 0)) throw new Error("Este pedido não tem valor definido.");
  const dinheiro = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
  const itemizado = opts.valor == null && p.itens.every((i) => i.preco != null);
  const itens = itemizado
    ? p.itens.map((i, k) => ({ external_code: `${k + 1}`, title: `${i.nome} (${i.tamanho})`.slice(0, 120), quantity: i.qtd, unit_price: dinheiro(Number(i.preco)) }))
    : [{ external_code: "1", title: `Pedido #${p.numero ?? ""} - ${opts.nomeLoja}`.slice(0, 120), quantity: 1, unit_price: dinheiro(valor) }];
  // total_amount precisa bater exatamente com a soma dos itens.
  const total = itens.reduce((s, i) => s + Math.round(Number(i.unit_price) * 100) * i.quantity, 0) / 100;
  const volta = `${opts.origem}/catalogo/${opts.slug}/obrigado?pedido=${p.id}`;
  const corpo = (restringe: boolean) => ({
    type: "online",
    processing_mode: "manual",
    total_amount: dinheiro(total),
    external_reference: p.id,
    description: `Pedido #${p.numero ?? ""} - ${opts.nomeLoja}`.slice(0, 200),
    items: itens,
    ...(opts.cliente?.email ? { payer: { email: opts.cliente.email, first_name: opts.cliente.nome?.split(" ")[0] } } : {}),
    config: {
      statement_descriptor: opts.nomeLoja.replace(/[^\w ]/g, "").slice(0, 22) || "LOJA",
      online: { success_url: volta, pending_url: volta, failure_url: volta, auto_return: "approved" },
      payment_method: { max_installments: 12, ...(restringe ? { not_allowed_types: ["ticket", "atm", "debit_card", "prepaid_card"] } : {}) },
    },
  });
  const envia = (restringe: boolean) => fetch(`${API}/v1/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(corpo(restringe)),
  });
  let r = await envia(true);
  // Se o Mercado Pago não aceitar a lista de meios bloqueados, cria sem ela (o lojista ainda pode limitar no painel dele).
  if (r.status === 400) r = await envia(false);
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.checkout_url) throw new Error(d.message ?? d.errors?.[0]?.message ?? "Não consegui criar a cobrança no Mercado Pago.");
  return d.checkout_url as string;
}

export type OrdemMp = {
  id: string;
  status: string;
  external_reference?: string;
  total_paid_amount?: string;
  transactions?: { payments?: { status: string; paid_amount?: string; payment_method?: { type?: string } }[] };
};

export async function buscaOrdem(token: string, id: string): Promise<OrdemMp | null> {
  const r = await fetch(`${API}/v1/orders/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
  return r.ok ? ((await r.json()) as OrdemMp) : null;
}

/** Pago de verdade: a ordem foi processada ou algum pagamento dela foi processado. */
export const ordemPaga = (o: OrdemMp) => o.status === "processed" || (o.transactions?.payments ?? []).some((p) => p.status === "processed");
