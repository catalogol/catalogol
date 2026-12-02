// Textos sugeridos que o lojista pode editar em Aparência.
export type TipoRecebe = "pronta" | "full" | "catalogo";
export type ItemRecebe = { tipo: TipoRecebe; texto?: string };
export type PerguntaFaq = { p: string; r: string };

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
