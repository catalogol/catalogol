const ORDEM = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

/** "S-4XL" vira ["S","M","L","XL","XXL","3XL","4XL"]. Faixas numéricas ("16-28") viram de 2 em 2. */
export function expandeTamanhos(faixa: string | null): string[] {
  if (!faixa || !faixa.trim()) return ["P", "M", "G", "GG"];
  if (/[,;/ ]/.test(faixa.trim())) return faixa.split(/[,;/ ]+/).map((t) => t.trim().toUpperCase()).filter(Boolean);
  const m = faixa.toUpperCase().match(/^([A-Z0-9]+)-([A-Z0-9]+)$/);
  if (!m) return [faixa];
  const [, de, ate] = m;
  if (/^\d+$/.test(de) && /^\d+$/.test(ate)) {
    const r: string[] = [];
    for (let n = Number(de); n <= Number(ate); n += 2) r.push(String(n));
    return r;
  }
  const i = ORDEM.indexOf(de);
  const j = ORDEM.indexOf(ate);
  return i >= 0 && j >= i ? ORDEM.slice(i, j + 1) : [faixa];
}
