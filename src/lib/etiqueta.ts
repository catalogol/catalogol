import type { ConfigFrete } from "@/lib/frete";

const SF = "https://api.superfrete.com";
const ME = "https://melhorenvio.com.br";
const userAgent = () => `Catalogol/1.0 (${process.env.ADMIN_EMAIL ?? "contato@nimbusmidias.com"})`;

export type Remetente = { nome: string; documento: string; telefone: string; email: string; cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string };
export type PedidoEtiqueta = {
  frete_servico: string;
  itens: { nome: string; qtd: number; preco: number | null }[];
  cliente: { nome: string; whatsapp: string; email: string | null; cep: string; rua: string; numero: string; complemento: string | null; bairro: string | null; cidade: string; uf: string };
  etiqueta_id: string | null;
  etiqueta_em: string | null;
};
export type ResultadoEtiqueta = { id: string; url: string | null; rastreio: string | null; valor: number | null };

const dig = (s: string | null | undefined) => String(s ?? "").replace(/\D/g, "");
const tel = (s: string) => { const d = dig(s); return d.length > 11 && d.startsWith("55") ? d.slice(2) : d; };

/** Campos que faltam no cadastro do remetente (vazio = tudo certo). */
export function faltaRemetente(r: Remetente): string[] {
  const f: string[] = [];
  if (r.nome.trim().length < 3) f.push("nome");
  if (![11, 14].includes(dig(r.documento).length)) f.push("CPF ou CNPJ");
  if (dig(r.cep).length !== 8) f.push("CEP");
  if (!r.rua.trim()) f.push("rua");
  if (!r.numero.trim()) f.push("número");
  if (!r.bairro.trim()) f.push("bairro");
  if (!r.cidade.trim()) f.push("cidade");
  if (!/^[A-Za-z]{2}$/.test(r.uf.trim())) f.push("UF");
  return f;
}

async function chama(url: string, token: string, body?: unknown, metodo = "POST") {
  const r = await fetch(url, {
    method: metodo,
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}`, "User-Agent": userAgent() },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const d = await r.json().catch(() => null);
  return { ok: r.ok, status: r.status, d };
}

/** Texto de erro legível a partir da resposta da API. */
function erroDe(d: unknown, padrao: string): string {
  const o = d as { message?: string; error?: string; errors?: Record<string, string[] | string> | string[] } | null;
  if (!o) return padrao;
  if (o.errors && typeof o.errors === "object") {
    const v = Object.values(o.errors).flat().map(String).filter(Boolean);
    if (v.length) return v.slice(0, 3).join(" · ");
  }
  return String(o.message ?? o.error ?? padrao);
}

function pessoa(p: { nome: string; telefone: string; email: string; cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string }, documento?: string) {
  const base: Record<string, unknown> = {
    name: p.nome, address: p.rua, number: p.numero, complement: p.complemento || undefined, district: p.bairro,
    city: p.cidade, state_abbr: p.uf.toUpperCase(), postal_code: dig(p.cep), phone: tel(p.telefone) || undefined, email: p.email || undefined,
  };
  if (documento) { const d = dig(documento); if (d.length === 14) base.company_document = d; else base.document = d; }
  return base;
}

/**
 * Cria, paga (com o saldo da conta do próprio lojista) e devolve o PDF da etiqueta.
 * Se o pedido já tem etiqueta criada, não cria outra: só retoma o pagamento ou reimprime (evita cobrança em dobro).
 */
export async function geraEtiqueta(cfg: ConfigFrete, rem: Remetente, p: PedidoEtiqueta, salvaId: (id: string) => Promise<void>): Promise<ResultadoEtiqueta> {
  const pecas = Math.max(1, p.itens.reduce((s, i) => s + (Number(i.qtd) || 0), 0));
  const valorDecl = Math.max(1, Math.round(p.itens.reduce((s, i) => s + (Number(i.preco) || 0) * (Number(i.qtd) || 0), 0) * 100) / 100);
  const produtos = p.itens.map((i) => ({ name: i.nome, quantity: Math.max(1, Number(i.qtd) || 1), unitary_value: Math.max(1, Number(i.preco) || 1) }));
  const volume = { height: Math.max(2, Math.round(cfg.altura_cm * pecas * 10) / 10), width: Math.max(11, cfg.largura_cm), length: Math.max(16, cfg.comprimento_cm), weight: Math.max(0.1, Math.round(cfg.peso_g * pecas) / 1000) };
  const de = pessoa({ ...rem }, rem.documento);
  const c = p.cliente;
  const para = pessoa({ nome: c.nome, telefone: c.whatsapp, email: c.email ?? "", cep: c.cep, rua: c.rua, numero: c.numero, complemento: c.complemento ?? "", bairro: c.bairro ?? "", cidade: c.cidade, uf: c.uf });
  const me = cfg.provedor === "melhorenvio";
  const nomeP = me ? "Melhor Envio" : "SuperFrete";
  const raiz = me ? `${ME}/api/v2/me` : `${SF}/api/v0`;

  let id = p.etiqueta_id;
  if (!id) {
    const corpo = me
      ? { service: Number(p.frete_servico), from: de, to: para, products: produtos, volumes: [volume], options: { insurance_value: valorDecl, receipt: false, own_hand: false, reverse: false, non_commercial: true, platform: "Catalogol" } }
      : { service: Number(p.frete_servico), from: de, to: para, products: produtos, volumes: volume, options: { insurance_value: valorDecl, receipt: false, own_hand: false, non_commercial: true }, platform: "Catalogol" };
    const r = await chama(`${raiz}/cart`, cfg.token!, corpo);
    if (!r.ok || !r.d?.id) throw new Error(r.status === 401 ? `Token do ${nomeP} inválido ou sem permissão para criar etiquetas.` : `${nomeP} não aceitou os dados: ${erroDe(r.d, "erro ao criar a etiqueta")}`);
    id = String(r.d.id);
    await salvaId(id); // guarda antes de cobrar: se algo falhar daqui pra frente, não cria outra etiqueta
  }

  let valor: number | null = null;
  if (!p.etiqueta_em) {
    const r = await chama(`${raiz}/${me ? "shipment/checkout" : "checkout"}`, cfg.token!, { orders: [id] });
    if (!r.ok) {
      const t = erroDe(r.d, "");
      throw new Error(/saldo|balance|insuficiente|insufficient/i.test(t) || r.status === 402 ? `Saldo insuficiente na sua conta do ${nomeP}. Adicione saldo lá e tente de novo (o pedido já está salvo, nada é cobrado em dobro).` : `${nomeP} não concluiu o pagamento da etiqueta: ${t || "erro desconhecido"}`);
    }
    const pr = r.d as { purchase?: { total?: number | string; price?: number | string }; total?: number | string } | null;
    const v = Number(pr?.purchase?.total ?? pr?.purchase?.price ?? pr?.total);
    valor = Number.isFinite(v) && v > 0 ? v : null;
    if (me) {
      const g = await chama(`${raiz}/shipment/generate`, cfg.token!, { orders: [id] });
      if (!g.ok) throw new Error(`Etiqueta paga, mas o Melhor Envio não conseguiu gerar: ${erroDe(g.d, "erro")}. Abra o pedido de novo para tentar outra vez.`);
    }
  }

  const imp = await chama(`${raiz}/${me ? "shipment/print" : "tag/print"}`, cfg.token!, me ? { mode: "public", orders: [id] } : { orders: [id] });
  const url = (imp.d as { url?: string } | null)?.url ?? null;

  let rastreio: string | null = null;
  const info = await chama(me ? `${raiz}/orders/${id}` : `${raiz}/order/info/${id}`, cfg.token!, undefined, "GET").catch(() => null);
  const t = (info?.d as { tracking?: string | null; self_tracking?: string | null } | null);
  if (t?.tracking || t?.self_tracking) rastreio = String(t.tracking ?? t.self_tracking);

  if (!imp.ok || !url) throw Object.assign(new Error(`Etiqueta criada e paga, mas não consegui o PDF agora (${erroDe(imp.d, "tente novamente em instantes")}).`), { id, valor, rastreio });
  return { id, url, rastreio, valor };
}
