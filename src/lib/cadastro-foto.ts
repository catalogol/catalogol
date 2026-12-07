// Padrões do cadastro por foto (módulo leve, também usado no navegador).
export const DESCRICAO_PADRAO = "{nome}. Tecido leve e confortável, acabamento reforçado e caimento de camisa de time. Escolha o seu tamanho e faça o pedido pelo WhatsApp.";

/** Aplica a descrição padrão da loja trocando {nome}, {time} e {temporada}. */
export function descricaoPadrao(modelo: string | null | undefined, v: { nome: string; time: string | null; temporada: string | null }): string {
  return (modelo?.trim() || DESCRICAO_PADRAO)
    .replaceAll("{nome}", v.nome)
    .replaceAll("{time}", v.time ?? "")
    .replaceAll("{temporada}", v.temporada ?? "")
    .replace(/\s{2,}/g, " ")
    .trim();
}
