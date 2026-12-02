const ORDEM = ["XS", "S", "M", "L", "XL", "XXL", "3XL", "4XL", "5XL"];

const PARA_PT: Record<string, string> = { XS: "PP", S: "P", L: "G", XL: "GG", XXL: "2GG", "2XL": "2GG", XXXL: "3G", "3XL": "3G", "4XL": "4G", "5XL": "5G" };

/** Traduz um tamanho para o padrão brasileiro (S→P, L→G, XL→GG, XXL→2GG, 3XL→3G, 4XL→4G). */
export function tamanhoEmPortugues(t: string): string {
  const u = t.trim().toUpperCase();
  return PARA_PT[u] ?? t.trim();
}

/** "S-4XL" vira ["P","M","G","GG","2GG","3G","4G"] (sempre em português). Faixas numéricas ("16-28") viram de 2 em 2. */
export function expandeTamanhos(faixa: string | null): string[] {
  return expandeBruto(faixa).map(tamanhoEmPortugues);
}

function expandeBruto(bruto: string | null): string[] {
  if (!bruto || !bruto.trim()) return ["P", "M", "G", "GG"];
  const faixa = bruto.replace(/[–—]/g, "-"); // o fornecedor escreve "S–4XL" com travessão longo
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

const ESCALA_PT = ["P", "M", "G", "GG", "2GG", "3G", "4G"];
const ESCALA_EN = ["S", "M", "L", "XL", "XXL", "3XL", "4XL"];

/** Sugere o tamanho pelo peso (kg) e, se informada, pela altura (cm). Devolve um dos tamanhos do produto. */
export function sugereTamanho(tamanhos: string[], pesoKg: number, alturaCm?: number): string | null {
  if (!(pesoKg >= 30 && pesoKg <= 250) || tamanhos.length === 0) return null;
  const faixas = [60, 72, 82, 92, 102, 112];
  let i = faixas.findIndex((f) => pesoKg <= f);
  if (i < 0) i = faixas.length;
  if (alturaCm && alturaCm >= 120) {
    if (alturaCm >= 185) i += 1;
    else if (alturaCm < 160) i -= 1;
  }
  i = Math.max(0, Math.min(ESCALA_PT.length - 1, i));
  const up = tamanhos.map((t) => t.toUpperCase());
  const achado = [ESCALA_PT[i], ESCALA_EN[i]].find((c) => up.includes(c));
  if (achado) return tamanhos[up.indexOf(achado)];
  return tamanhos[Math.min(i, tamanhos.length - 1)];
}
