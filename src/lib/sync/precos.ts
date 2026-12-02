export type PrecoCategoria = { preco: number; preco_antigo: number | null };

/** Para cada categoria, o preço mais usado entre os produtos que a loja já tem (vale para os novos que chegarem). */
export function precosPorCategoria(linhas: { categoria: string | null; preco: number | null; preco_antigo: number | null }[]): Map<string, PrecoCategoria> {
  const contagem = new Map<string, Map<string, { n: number; v: PrecoCategoria }>>();
  for (const l of linhas) {
    if (!l.categoria || l.preco == null) continue;
    const chave = `${l.preco}|${l.preco_antigo ?? ""}`;
    const porPreco = contagem.get(l.categoria) ?? new Map();
    const atual = porPreco.get(chave);
    if (atual) atual.n++;
    else porPreco.set(chave, { n: 1, v: { preco: Number(l.preco), preco_antigo: l.preco_antigo == null ? null : Number(l.preco_antigo) } });
    contagem.set(l.categoria, porPreco);
  }
  const resultado = new Map<string, PrecoCategoria>();
  for (const [cat, porPreco] of contagem) {
    let melhor: { n: number; v: PrecoCategoria } | null = null;
    for (const x of porPreco.values()) if (!melhor || x.n > melhor.n) melhor = x;
    if (melhor) resultado.set(cat, melhor.v);
  }
  return resultado;
}

/** Trava de segurança: se sumiu gente demais de uma vez, provavelmente é falha do Yupoo, não o fornecedor limpando o catálogo. */
export function remocaoSegura(candidatos: number, totalImportados: number): boolean {
  return candidatos <= Math.max(20, Math.floor(totalImportados * 0.3));
}
