import sharp from "sharp";

/**
 * Tabelas de medidas e outras artes do fornecedor (fundo branco, sem cor) não são fotos do produto.
 * Medido em fotos reais do Yupoo: tabelas ficam com 55% a 85% dos pontos brancos e quase nenhuma cor;
 * fotos de produto têm menos de 5% de branco.
 */
export async function ehFotoDeProduto(buf: Buffer): Promise<boolean> {
  try {
    const { data } = await sharp(buf).resize(48, 48, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const n = data.length / 3;
    let brancos = 0;
    let coloridos = 0;
    for (let i = 0; i < data.length; i += 3) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if ((r + g + b) / 3 >= 235) brancos++;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 40) coloridos++;
    }
    return !(brancos / n >= 0.4 && coloridos / n <= 0.08);
  } catch {
    return true; // na dúvida, mantém a foto
  }
}
