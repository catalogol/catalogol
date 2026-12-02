// Separa o que é artigo esportivo (camisas, kits, agasalhos de time) do resto do catálogo
// (shorts casuais, calças, moletons, camisetas lifestyle, bonés, tênis...). O fornecedor mistura tudo no mesmo Yupoo.

const LIXO = /yupoo\.com|password/i;
const CAMISA = /\b(jerseys?|kits?|player version|fan version|goalkeeper)\b/i;
// "NK Grey ...", "JB Red ...": código de duas letras da marca (Nike, Jordan, Adidas...) seguido de cor/descrição
const CODIGO_DE_MARCA = /^(NK|JB|AD|NB|UA|OR|PM|PU|GG|LV|CH|CK|TNF|AJ)\s/;
const CASUAL =
  /\b(cargo|pants|trousers|sweatpants|joggers?|jeans|hoodies?|sweatshirts?|sweaters?|t-?shirts?|tees?|polos?|streetwear|casual|lifestyle|drawstring|trench|coats?|bags?|backpacks?|shoes?|sneakers?|slides?|slippers?|hats?|caps?|beanies?|socks?|underwear|belts?|wallets?|watch(es)?|perfumes?|glasses|sunglasses)\b/i;
const AGASALHO = /\b(windbreaker|jacket|tracksuit)\b/i;
const SHORTS = /\bshorts?\b/i;
const TEMPORADA = /\b\d{2}\/\d{2}\b|\b(19|20)\d{2}\b/;

export function ehArtigoEsportivo(titulo: string): boolean {
  const t = titulo.trim();
  if (LIXO.test(t)) return false;
  if (CAMISA.test(t)) return true;
  if (AGASALHO.test(t)) return true; // agasalhos entram, mesmo os de marca (NK, AD...)
  if (CODIGO_DE_MARCA.test(t)) return false;
  if (CASUAL.test(t)) return false;
  if (SHORTS.test(t)) return TEMPORADA.test(t); // short de time (ex.: "Barcelona 26/27 Away Shorts") entra; short solto, não
  return true;
}
