// Textos sugeridos que o lojista pode editar em Aparência.
export type TipoRecebe = "pronta" | "full" | "catalogo";
export type ItemRecebe = { tipo: TipoRecebe; texto?: string };
export type PerguntaFaq = { p: string; r: string };

/** Configuração das seções da home que o lojista liga/desliga em Aparência. Ligas e categorias vêm DESLIGADAS por padrão e sem arte: o lojista liga e envia as imagens. */
export type ConfigVitrine = {
  ligas: { visivel: boolean; ocultas: string[] };
  categorias: { visivel: boolean; ocultas: string[]; /** Categorias criadas pelo lojista, mesmo sem produtos. */ extras: string[] };
  depoimentos: { visivel: boolean };
  /** Imagens dos cartões enviadas pelo lojista: chave "liga:Nome" ou "cat:Nome". */
  imagens: Record<string, string>;
  favicon: string | null;
  /** Fundo do catálogo: claro (padrão) ou escuro. */
  tema: "claro" | "escuro";
  /** Produtos da fileira "Lançamentos" da home, escolhidos pelo lojista (vazio = os 12 mais novos). */
  lancamentos: string[];
  /** true = o lojista escolheu a fileira (mesmo vazia); false = automática (12 mais novos). */
  lancamentosManual: boolean;
  /** Altura da logo no cabeçalho do catálogo, em px (padrão 44). */
  logoAltura: number;
  /** Cor do texto da barra rotativa do topo (null = automática, clara ou escura conforme o fundo). */
  avisoTexto: string | null;
  /** Cor dos botões de compra (Adicionar ao carrinho, Finalizar, Pagar). null = padrão. */
  corBotao: string | null;
  /** Cor dos valores (preços) na loja. null = cor principal. */
  corPreco: string | null;
  /** Cor dos ícones e textos do menu do topo. null = automática (clara ou escura conforme o fundo). */
  corMenu: string | null;
  /** Textos das páginas de informações do rodapé editados pelo lojista (por id). Vazio = texto padrão. */
  politicas: Record<string, string>;
  /** Páginas de política criadas pelo lojista (aparecem no rodapé e em Informações). */
  politicasExtras: { id: string; t: string; x: string }[];
  /** Dados da empresa que aparecem no rodapé da loja (razão social, CNPJ, contato e endereço). */
  empresa: { razao: string; cnpj: string; email: string; endereco: string };
  /** Como a loja vende: só pedido pelo WhatsApp (catalogo), só pagamento na loja (site) ou os dois (ambos, padrão). */
  modoVenda: "catalogo" | "site" | "ambos";
  /** Mostra o WhatsApp da loja no site (botão flutuante, rodapé, avisos). false = nenhum WhatsApp aparece; vale com pagamento online. */
  mostrarWhats: boolean;
  /** Onde o lojista já vende (resposta do cadastro): instagram, whatsapp, plataforma, ou comecando. */
  jaVende: string[];
  /** Título e descrição que aparecem no Google e na prévia do link (WhatsApp, Instagram). null = automático. */
  seoTitulo: string | null;
  seoDescricao: string | null;
  /** De onde vêm os produtos: estoque próprio, dropshipping (fornecedor envia) ou os dois. null = não informado. */
  origemProdutos: "estoque" | "dropshipping" | "ambos" | null;
  /** Nicho da loja: "futebol" (camisas de time: ligas, times e textos de camisa) ou "geral" (qualquer outro: roupas, tênis, acessórios...). */
  nicho: "futebol" | "geral";
  /** Ícones redondos "Escolha por peça" (só no nicho geral): nome exibido, categoria que abre e imagem. */
  pecas: { nome: string; categoria: string; img: string }[];
  /** Como as seções de produtos da home aparecem: "carrossel" (uma fileira que rola, padrão) ou "grade" (produtos um embaixo do outro, em linhas). */
  layoutVitrines: "carrossel" | "grade";
  /** Menu do topo: mostrar Clubes/Seleções e quais categorias aparecem (null = automático, as 6 com mais produtos). */
  menu: { clubes: boolean; selecoes: boolean; categorias: string[] | null };
};
export const VITRINE_PADRAO: ConfigVitrine = { ligas: { visivel: false, ocultas: [] }, categorias: { visivel: false, ocultas: [], extras: [] }, depoimentos: { visivel: true }, imagens: {}, favicon: null, tema: "claro", lancamentos: [], lancamentosManual: false, logoAltura: 44, avisoTexto: null, corBotao: null, corPreco: null, corMenu: null, politicas: {}, politicasExtras: [], empresa: { razao: "", cnpj: "", email: "", endereco: "" }, modoVenda: "ambos", mostrarWhats: true, jaVende: [], origemProdutos: null, seoTitulo: null, seoDescricao: null, nicho: "futebol", pecas: [], layoutVitrines: "carrossel", menu: { clubes: true, selecoes: true, categorias: null } };
/** Loja de demonstração: continua com ligas e categorias ligadas e com as artes da Catalogol. */
export const LOJA_DEMO = "demonstracao";
/** `demo`: a loja de demonstração nunca mostra o WhatsApp, mesmo que o número esteja no cadastro. */
export function lerVitrine(v: unknown, secoesLigadas = false, demo = false): ConfigVitrine {
  const o = (v && typeof v === "object" ? v : {}) as Partial<Record<"ligas" | "categorias" | "depoimentos", { visivel?: unknown; ocultas?: unknown; extras?: unknown }>> & { imagens?: unknown; favicon?: unknown; tema?: unknown };
  const imagens: Record<string, string> = {};
  if (o.imagens && typeof o.imagens === "object") for (const [k, u] of Object.entries(o.imagens)) if (typeof u === "string" && u) imagens[k] = u;
  const lista = (x: unknown) => (Array.isArray(x) ? x.filter((n): n is string => typeof n === "string") : []);
  return {
    ligas: { visivel: typeof o.ligas?.visivel === "boolean" ? o.ligas.visivel : secoesLigadas, ocultas: lista(o.ligas?.ocultas) },
    categorias: { visivel: typeof o.categorias?.visivel === "boolean" ? o.categorias.visivel : secoesLigadas, ocultas: lista(o.categorias?.ocultas), extras: lista(o.categorias?.extras) },
    depoimentos: { visivel: o.depoimentos?.visivel !== false },
    imagens,
    favicon: typeof o.favicon === "string" && o.favicon ? o.favicon : null,
    tema: o.tema === "escuro" ? "escuro" : "claro",
    lancamentos: lista((o as { lancamentos?: unknown }).lancamentos),
    avisoTexto: (() => { const c = (o as { avisoTexto?: unknown }).avisoTexto; return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null; })(),
    corPreco: (() => { const c = (o as { corPreco?: unknown }).corPreco; return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null; })(),
    corBotao: (() => { const c = (o as { corBotao?: unknown }).corBotao; return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null; })(),
    corMenu: (() => { const c = (o as { corMenu?: unknown }).corMenu; return typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c) ? c : null; })(),
    politicasExtras: (() => { const x = (o as { politicasExtras?: unknown }).politicasExtras; if (!Array.isArray(x)) return []; return x.flatMap((i): { id: string; t: string; x: string }[] => { const r = i as { id?: unknown; t?: unknown; x?: unknown }; return typeof r?.id === "string" && /^[a-z0-9-]{1,30}$/.test(r.id) && typeof r.t === "string" && r.t.trim() ? [{ id: r.id, t: r.t.trim().slice(0, 60), x: typeof r.x === "string" ? r.x.slice(0, 6000) : "" }] : []; }).slice(0, 10); })(),
    politicas: (() => { const r: Record<string, string> = {}; const x = (o as { politicas?: unknown }).politicas; if (x && typeof x === "object") for (const [k, t] of Object.entries(x)) if (typeof t === "string" && t.trim() && k.length < 20) r[k] = t.slice(0, 4000); return r; })(),
    empresa: (() => { const e = ((o as { empresa?: unknown }).empresa ?? {}) as Record<string, unknown>; const t = (k: string, n: number) => (typeof e[k] === "string" ? (e[k] as string).trim().slice(0, n) : ""); return { razao: t("razao", 120), cnpj: t("cnpj", 24), email: t("email", 120), endereco: t("endereco", 200) }; })(),
    menu: (() => { const m = ((o as { menu?: unknown }).menu ?? {}) as { clubes?: unknown; selecoes?: unknown; categorias?: unknown }; return { clubes: m.clubes !== false, selecoes: m.selecoes !== false, categorias: Array.isArray(m.categorias) ? m.categorias.filter((c): c is string => typeof c === "string" && !!c).slice(0, 12) : null }; })(),
    layoutVitrines: (o as { layoutVitrines?: unknown }).layoutVitrines === "grade" ? "grade" : "carrossel",
    nicho: (o as { nicho?: unknown }).nicho === "geral" ? "geral" : "futebol",
    pecas: (() => { const x = (o as { pecas?: unknown }).pecas; if (!Array.isArray(x)) return []; return x.flatMap((i): { nome: string; categoria: string; img: string }[] => { const r = i as { nome?: unknown; categoria?: unknown; img?: unknown }; return typeof r.nome === "string" && typeof r.categoria === "string" && typeof r.img === "string" && r.nome && r.img ? [{ nome: r.nome.slice(0, 40), categoria: r.categoria.slice(0, 60), img: r.img }] : []; }).slice(0, 12); })(),
    mostrarWhats: !demo && (o as { mostrarWhats?: unknown }).mostrarWhats !== false,
    modoVenda: (() => { const m = (o as { modoVenda?: unknown }).modoVenda; return m === "catalogo" || m === "site" ? m : "ambos"; })(),
    jaVende: (() => { const x = (o as { jaVende?: unknown }).jaVende; return Array.isArray(x) ? x.filter((n): n is string => ["instagram", "whatsapp", "plataforma", "comecando"].includes(String(n))) : []; })(),
    origemProdutos: (() => { const m = (o as { origemProdutos?: unknown }).origemProdutos; return m === "estoque" || m === "dropshipping" || m === "ambos" ? m : null; })(),
    seoTitulo: (() => { const t = (o as { seoTitulo?: unknown }).seoTitulo; return typeof t === "string" && t.trim() ? t.trim().slice(0, 70) : null; })(),
    seoDescricao: (() => { const t = (o as { seoDescricao?: unknown }).seoDescricao; return typeof t === "string" && t.trim() ? t.trim().slice(0, 200) : null; })(),
    logoAltura: (() => { const n = Number((o as { logoAltura?: unknown }).logoAltura); return Number.isFinite(n) ? Math.min(120, Math.max(28, Math.round(n))) : 44; })(),
    lancamentosManual: (o as { lancamentosManual?: unknown }).lancamentosManual === true || lista((o as { lancamentos?: unknown }).lancamentos).length > 0,
  };
}

export const TIPOS_RECEBE: { tipo: TipoRecebe; titulo: string; texto: string }[] = [
  { tipo: "pronta", titulo: "Pronta Entrega", texto: "Peças que já estão com a gente. É o jeito mais rápido: fechou o pedido, a camisa é separada e postada." },
  { tipo: "full", titulo: "Envio Full", texto: "Peças do estoque de um fornecedor aqui no Brasil, que saem direto de lá. Não vêm de fora, então chegam bem antes do catálogo." },
  { tipo: "catalogo", titulo: "Catálogo", texto: "Camisas feitas sob encomenda, com a variedade toda: qualquer time, qualquer modelo. Em troca, é o prazo mais longo." },
];

export const FAQ_PADRAO: PerguntaFaq[] = [
  { p: "Qual o prazo de entrega?", r: "O prazo depende do tipo de envio e do seu endereço. Fale com a gente pelo WhatsApp e confirmamos o prazo certinho para a sua região." },
  { p: "Como faço para comprar?", r: "Escolha a camisa e o tamanho, adicione ao pedido e toque em Finalizar compra. O pedido vai pronto para o nosso WhatsApp, e a gente combina o pagamento e o envio por lá." },
  { p: "As camisas são de qualidade?", r: "Sim. Trabalhamos com camisas de boa qualidade, com acabamento e tecido próprios para o uso no dia a dia. Qualquer dúvida sobre um modelo, é só chamar." },
  { p: "Posso trocar se o tamanho não servir?", r: "Pode. Se o tamanho não servir, avise a gente pelo WhatsApp e combinamos a troca. Use o provador virtual na página do produto para acertar de primeira." },
  { p: "Quais as formas de pagamento?", r: "As formas de pagamento são combinadas direto com a loja pelo WhatsApp, na hora de fechar o pedido." },
];

/** Artes das ligas e categorias usadas SÓ na loja de demonstração. As outras lojas começam sem arte e o lojista envia as próprias em Aparência. */
export const IMG_LIGAS: Record<string, string> = {
  "Seleções": "/banners/ligas/selecoes.webp",
  "Brasileirão": "/banners/ligas/brasileirao.webp",
  "Premier League": "/banners/ligas/premier-league.webp",
  "La Liga": "/banners/ligas/la-liga.webp",
  "Serie A": "/banners/ligas/serie-a.webp",
  "Bundesliga": "/banners/ligas/bundesliga.webp",
  "Ligue 1": "/banners/ligas/ligue-1.webp",
  "Liga Portugal": "/banners/ligas/liga-portugal.webp",
  "Belgium": "/banners/ligas/belgium.webp",
  "Eredivisie": "/banners/ligas/eredivisie.webp",
  "Poland": "/banners/ligas/poland.webp",
  "Süper Lig": "/banners/ligas/super-lig.webp",
  "Czech Republic": "/banners/ligas/czech-republic.webp",
  "Norway": "/banners/ligas/norway.webp",
  "Romania": "/banners/ligas/romania.webp",
  "Russia": "/banners/ligas/russia.webp",
  "Sweden": "/banners/ligas/sweden.webp",
  "Ukraine": "/banners/ligas/ukraine.webp",
  "Bulgaria": "/banners/ligas/bulgaria.webp",
  "Greece": "/banners/ligas/greece.webp",
  "Israel": "/banners/ligas/israel.webp",
  "Serbia": "/banners/ligas/serbia.webp",
  "Austria": "/banners/ligas/austria.webp",
  "Denmark": "/banners/ligas/denmark.webp",
  "Escócia": "/banners/ligas/escocia.webp",
  "Switzerland": "/banners/ligas/switzerland.webp",
  "Croatia": "/banners/ligas/croatia.webp",
};
export const IMG_CATEGORIAS: Record<string, string> = {
  "torcedor": "/banners/categorias/torcedor.webp",
  "jogador": "/banners/categorias/jogador.webp",
  "feminino": "/banners/categorias/feminino.webp",
  "infantil": "/banners/categorias/infantil.webp",
  "retro": "/banners/categorias/retro.webp",
  "treino": "/banners/categorias/treino.webp",
  "agasalho": "/banners/categorias/agasalho.webp",
  "goleiro": "/banners/categorias/goleiro.webp",
  "selecoes": "/banners/categorias/selecoes.webp",
  "nba": "/banners/categorias/nba.webp",
  "nfl": "/banners/categorias/nfl.webp",
  "caixas de presente": "/banners/categorias/caixas-de-presente.webp",
};

export type Depoimento = { nome: string; cidade: string; texto: string; foto: string };
/** Sem depoimentos de exemplo: cada loja cadastra os feedbacks reais dos próprios clientes. Vazio = a seção fica escondida. */
export const DEPOIMENTOS_PADRAO: Depoimento[] = [];

/** Blocos das páginas de informações do rodapé, com o texto padrão (o lojista pode trocar cada um). */
export const POLITICAS_IDS: { id: string; t: string }[] = [
  { id: "sobre", t: "Sobre a loja" },
  { id: "trocas", t: "Trocas e devoluções" },
  { id: "prazo", t: "Prazo de entrega" },
  { id: "pagamento", t: "Formas de pagamento" },
  { id: "duvidas", t: "Tirar dúvidas" },
  { id: "privacidade", t: "Política de privacidade" },
  { id: "termos", t: "Termos de uso" },
  { id: "cookies", t: "Política de cookies" },
];
/** Versão do FAQ padrão para lojas que não mostram o WhatsApp. */
export const FAQ_PADRAO_SEM_ZAP: PerguntaFaq[] = [
  { p: "Qual o prazo de entrega?", r: "O prazo depende do tipo de envio e do seu endereço. Você vê o prazo certinho para a sua região na hora de finalizar a compra." },
  { p: "Como faço para comprar?", r: "Escolha a camisa e o tamanho, adicione ao pedido e toque em Finalizar compra. Você paga direto na loja, por Pix ou cartão, e acompanha o envio pelo rastreio." },
  { p: "As camisas são de qualidade?", r: "Sim. Trabalhamos com camisas de boa qualidade, com acabamento e tecido próprios para o uso no dia a dia." },
  { p: "Posso trocar se o tamanho não servir?", r: "Pode. Se o tamanho não servir, entre em contato pelo e-mail da loja e combinamos a troca. Use o provador virtual na página do produto para acertar de primeira." },
  { p: "Quais as formas de pagamento?", r: "Você paga direto na loja, por Pix ou cartão de crédito, de forma segura." },
];
/** Troca os termos de camisa de time pelos de uma loja de qualquer outro nicho. */
const geral = (t: string) => t.replace(/As camisas são de qualidade\?/g, "As peças são de qualidade?").replace(/Trabalhamos com camisas de boa qualidade, com acabamento e tecido próprios para o uso no dia a dia/g, "Trabalhamos com peças de boa qualidade, com acabamento e material próprios para o uso no dia a dia").replace(/Escolha a camisa e o tamanho/g, "Escolha a peça e o tamanho").replace(/camisas de time de alta qualidade/g, "peças de alta qualidade");
export const faqPadrao = (semZap: boolean, nicho: "futebol" | "geral" = "futebol") => {
  const base = semZap ? FAQ_PADRAO_SEM_ZAP : FAQ_PADRAO;
  return nicho === "geral" ? base.map((f) => ({ p: geral(f.p), r: geral(f.r) })) : base;
};
/** Palavras que mudam conforme o nicho da loja. */
export const termosNicho = (nicho: "futebol" | "geral") => (nicho === "geral" ? { itens: "peças", item: "peça", buscar: "Buscar produto..." } : { itens: "camisas", item: "camisa", buscar: "Buscar camisa ou time..." });

export function politicaPadrao(id: string, nome: string, semZap = false, nicho: "futebol" | "geral" = "futebol"): string {
  const t = politicaBase(id, nome, semZap);
  return nicho === "geral" ? geral(t) : t;
}
function politicaBase(id: string, nome: string, semZap: boolean): string {
  switch (id) {
    case "privacidade": return `A ${nome} respeita a sua privacidade e trata seus dados conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).\n\nColetamos apenas o necessário para concluir a sua compra: nome, e-mail, telefone, CPF (quando exigido para o pagamento ou a emissão da nota) e endereço de entrega. Usamos esses dados para processar o pedido, entregar, emitir nota fiscal quando aplicável, falar com você sobre a compra e cumprir obrigações legais.\n\nCompartilhamos dados somente com quem é necessário para a compra acontecer: processadores de pagamento, transportadoras e a plataforma Catalogol, que hospeda a loja. Não vendemos seus dados.\n\nGuardamos as informações pelo tempo necessário para cumprir a finalidade e as obrigações legais. Você pode pedir acesso, correção ou exclusão dos seus dados, ou revogar um consentimento, pelo contato da loja informado no rodapé.`;
    case "termos": return `Ao comprar na ${nome}, você concorda com estas condições.\n\nOs preços, as imagens e a disponibilidade dos produtos podem mudar sem aviso, e pedidos só são confirmados após a aprovação do pagamento. As imagens são ilustrativas e pequenas diferenças de cor podem ocorrer conforme a tela.\n\nAs condições de entrega, trocas e devoluções estão nas páginas Prazo de entrega e Trocas e devoluções. Em compras feitas pela internet, você tem direito de se arrepender em até 7 dias corridos após o recebimento (art. 49 do Código de Defesa do Consumidor).\n\nOs conteúdos desta loja (textos, imagens e marca) pertencem à ${nome} ou a seus licenciantes e não podem ser copiados sem autorização. Dúvidas ou reclamações: use o contato da loja informado no rodapé.`;
    case "cookies": return `Cookies são pequenos arquivos guardados no seu aparelho quando você visita um site.\n\nNesta loja usamos cookies necessários, que mantêm o carrinho e o funcionamento básico do site e não podem ser desativados. Quando a loja usa ferramentas de medição e anúncios (como Meta Pixel, TikTok Pixel, Google Analytics ou Google Ads), elas só são ativadas depois que você aceita no aviso de cookies, e servem para entender o uso do site e mostrar anúncios mais relevantes.\n\nVocê pode mudar de ideia a qualquer momento limpando os dados do site no navegador, o que faz o aviso aparecer de novo. Mais informações sobre o tratamento dos seus dados estão na Política de privacidade.`;
  }
  if (semZap) {
    switch (id) {
      case "sobre": return `A ${nome} trabalha com camisas de time de alta qualidade, com envio para todo o Brasil.`;
      case "trocas": return "Se o tamanho não servir ou houver algum problema, entre em contato em até 7 dias após o recebimento que resolvemos a troca.";
      case "prazo": return "Enviamos para todo o Brasil com código de rastreio. O prazo depende do tipo de envio escolhido e da sua região, e você vê o prazo na hora de finalizar a compra.";
      case "pagamento": return "Aceitamos Pix e cartão de crédito, com pagamento seguro direto na loja.";
      default: return "Ficou com alguma dúvida? Entre em contato pelo e-mail da loja e respondemos rapidinho.";
    }
  }
  switch (id) {
    case "sobre": return `A ${nome} trabalha com camisas de time de alta qualidade, com atendimento direto pelo WhatsApp do começo ao fim.`;
    case "trocas": return "Se o tamanho não servir ou houver algum problema, chame no WhatsApp em até 7 dias após o recebimento que resolvemos a troca.";
    case "prazo": return "Enviamos para todo o Brasil com código de rastreio. O prazo depende do tipo de envio escolhido e da sua região; confirmamos tudo no atendimento.";
    case "pagamento": return "Aceitamos PIX e cartão de crédito. Combine os detalhes e o parcelamento direto no WhatsApp.";
    default: return "Ficou com alguma dúvida? Chame no WhatsApp e respondemos rapidinho.";
  }
}
