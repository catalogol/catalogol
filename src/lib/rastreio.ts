/** Link de consulta pública do código de rastreio. Correios e Jadlog têm página própria; o resto cai no Google. */
export function linkRastreio(codigo: string, transportadora?: string | null): string {
  const c = codigo.trim();
  const t = (transportadora ?? "").toLowerCase();
  if (/^[a-z]{2}\d{9}[a-z]{2}$/i.test(c) || t.includes("correios") || t.includes("sedex") || t.includes("pac")) return `https://rastreamento.correios.com.br/app/index.php?objetos=${encodeURIComponent(c)}`;
  if (t.includes("jadlog")) return `https://www.jadlog.com.br/tracking?cte=${encodeURIComponent(c)}`;
  return `https://www.google.com/search?q=${encodeURIComponent(`rastrear ${transportadora ?? ""} ${c}`.replace(/\s+/g, " "))}`;
}
