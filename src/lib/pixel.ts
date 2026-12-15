/** Pixels de rastreamento da loja (Meta, TikTok, Google). Só guardamos IDs, nunca código solto, então não há risco de script malicioso na vitrine. */
export type Pixels = {
  meta?: string; // Meta (Facebook/Instagram) Pixel ID: só números
  tiktok?: string; // TikTok Pixel ID: letras e números
  ga4?: string; // G-XXXXXXXXXX
  gtm?: string; // GTM-XXXXXXX
  ads?: string; // AW-XXXXXXXXX
  adsRotulo?: string; // rótulo da conversão de compra (opcional)
};

const RE = {
  meta: /^\d{10,20}$/,
  tiktok: /^[A-Z0-9]{10,30}$/i,
  ga4: /^G-[A-Z0-9]{6,15}$/i,
  gtm: /^GTM-[A-Z0-9]{4,10}$/i,
  ads: /^AW-\d{6,15}$/i,
  adsRotulo: /^[A-Za-z0-9_-]{6,40}$/,
} as const;

/** Lê e valida o que veio do banco; o que estiver fora do formato é ignorado. */
export function lerPixels(raw: unknown): Pixels {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: Pixels = {};
  for (const k of Object.keys(RE) as (keyof typeof RE)[]) {
    const v = typeof o[k] === "string" ? (o[k] as string).trim() : "";
    if (v && RE[k].test(v)) out[k] = k === "ga4" || k === "gtm" || k === "ads" ? v.toUpperCase() : v;
  }
  return out;
}

/** Valida um campo digitado no painel; devolve a mensagem de erro ou null. */
export function erroDoCampo(k: keyof Pixels, v: string): string | null {
  const t = v.trim();
  if (!t) return null;
  if (RE[k].test(t)) return null;
  const dicas: Record<keyof Pixels, string> = {
    meta: "O ID do Pixel da Meta tem só números (15 ou 16 dígitos).",
    tiktok: "O ID do Pixel do TikTok tem letras e números (ex.: C4ABCDEF1234567890).",
    ga4: "O ID do Google Analytics 4 começa com G- (ex.: G-ABC123XYZ4).",
    gtm: "O ID do Google Tag Manager começa com GTM- (ex.: GTM-ABC1234).",
    ads: "O ID do Google Ads começa com AW- (ex.: AW-123456789).",
    adsRotulo: "O rótulo da conversão tem letras, números, _ ou - (ex.: AbC-dEfGhIjKlMn).",
  };
  return dicas[k];
}

export type ItemEvento = { id: string; nome: string; preco?: number | null; qtd?: number; categoria?: string | null };
export type DadosEvento = { itens?: ItemEvento[]; valor?: number; pedido?: string; busca?: string };

type W = Window & {
  fbq?: (...a: unknown[]) => void;
  ttq?: { track: (n: string, p?: unknown, o?: unknown) => void; page: () => void };
  gtag?: (...a: unknown[]) => void;
  dataLayer?: unknown[];
  __pixels?: Pixels;
};

/** Dispara o evento em todos os pixels configurados. Seguro de chamar sempre: sem pixel, não faz nada. */
export function rastreia(evento: "PageView" | "ViewContent" | "AddToCart" | "InitiateCheckout" | "Purchase" | "Lead" | "Contact" | "Search", d: DadosEvento = {}) {
  if (typeof window === "undefined") return;
  const w = window as W;
  const cfg = w.__pixels;
  if (!cfg) return;
  try {
    const itens = d.itens ?? [];
    const valor = d.valor ?? itens.reduce((s, i) => s + (i.preco ?? 0) * (i.qtd ?? 1), 0);
    const ids = itens.map((i) => i.id);
    const ga = itens.map((i) => ({ item_id: i.id, item_name: i.nome, price: i.preco ?? 0, quantity: i.qtd ?? 1, ...(i.categoria ? { item_category: i.categoria } : {}) }));
    const base = { currency: "BRL", value: Number(valor.toFixed(2)) };

    if (cfg.meta && w.fbq) {
      const conteudo = { content_ids: ids, content_type: "product", contents: itens.map((i) => ({ id: i.id, quantity: i.qtd ?? 1, item_price: i.preco ?? 0 })), num_items: itens.reduce((s, i) => s + (i.qtd ?? 1), 0) };
      if (evento === "PageView") w.fbq("trackSingle", cfg.meta, "PageView");
      else if (evento === "Search") w.fbq("trackSingle", cfg.meta, "Search", { search_string: d.busca ?? "" });
      else if (evento === "Contact" || evento === "Lead") w.fbq("trackSingle", cfg.meta, evento, evento === "Lead" && valor ? { ...base } : {});
      else if (evento === "Purchase") w.fbq("trackSingle", cfg.meta, "Purchase", { ...base, ...conteudo }, d.pedido ? { eventID: d.pedido } : undefined);
      else w.fbq("trackSingle", cfg.meta, evento, { ...base, ...conteudo });
    }

    if (cfg.tiktok && w.ttq) {
      const nome = { PageView: "", ViewContent: "ViewContent", AddToCart: "AddToCart", InitiateCheckout: "InitiateCheckout", Purchase: "CompletePayment", Lead: "SubmitForm", Contact: "Contact", Search: "Search" }[evento];
      const conteudo = { contents: itens.map((i) => ({ content_id: i.id, content_name: i.nome, quantity: i.qtd ?? 1, price: i.preco ?? 0 })), content_type: "product" };
      if (evento === "PageView") w.ttq.page();
      else if (evento === "Search") w.ttq.track("Search", { query: d.busca ?? "" });
      else if (evento === "Contact") w.ttq.track(nome);
      else w.ttq.track(nome, { ...base, ...conteudo }, d.pedido ? { event_id: d.pedido } : undefined);
    }

    const nomeGa = { PageView: "page_view", ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout", Purchase: "purchase", Lead: "generate_lead", Contact: "contact", Search: "search" }[evento];
    const payload: Record<string, unknown> = evento === "Search" ? { search_term: d.busca ?? "" } : evento === "Contact" || evento === "PageView" ? {} : { ...base, items: ga, ...(d.pedido ? { transaction_id: d.pedido } : {}) };
    if (cfg.ga4 && w.gtag) w.gtag("event", nomeGa, payload);
    if (cfg.gtm && w.dataLayer) {
      if (evento === "Purchase" || evento === "AddToCart" || evento === "ViewContent" || evento === "InitiateCheckout") w.dataLayer.push({ ecommerce: null });
      w.dataLayer.push({ event: nomeGa, ...payload, ...(evento === "Purchase" || evento === "AddToCart" || evento === "ViewContent" || evento === "InitiateCheckout" ? { ecommerce: { ...base, items: ga, ...(d.pedido ? { transaction_id: d.pedido } : {}) } } : {}) });
    }
    if (evento === "Purchase" && cfg.ads && cfg.adsRotulo && w.gtag) {
      w.gtag("event", "conversion", { send_to: `${cfg.ads}/${cfg.adsRotulo}`, ...base, ...(d.pedido ? { transaction_id: d.pedido } : {}) });
    }
  } catch {}
}

/** Evita contar a mesma compra duas vezes (recarregar a página de pagamento, por exemplo). */
export function compraJaContada(pedido: string): boolean {
  try {
    const k = `catalogol:pixel:compra:${pedido}`;
    if (localStorage.getItem(k)) return true;
    localStorage.setItem(k, "1");
  } catch {}
  return false;
}
