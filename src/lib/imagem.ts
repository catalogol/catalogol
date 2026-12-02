/** Reduz a imagem no navegador antes de enviar (a Vercel limita o corpo da requisição a ~4,5 MB). */
export async function reduzImagem(arquivo: File, maxLado: number, qualidade = 0.85): Promise<Blob> {
  const bmp = await createImageBitmap(arquivo);
  const escala = Math.min(1, maxLado / Math.max(bmp.width, bmp.height));
  const largura = Math.round(bmp.width * escala);
  const altura = Math.round(bmp.height * escala);
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  tela.getContext("2d")!.drawImage(bmp, 0, 0, largura, altura);
  // PNG preserva transparência (logos e escudos); o resto vira WebP, bem mais leve.
  const tipo = arquivo.type === "image/png" ? "image/png" : "image/webp";
  const blob: Blob | null = await new Promise((ok) => tela.toBlob(ok, tipo, qualidade));
  if (!blob) throw new Error("Não consegui processar a imagem.");
  return blob;
}

export async function enviaImagem(tipo: "logo" | "banner" | "escudo" | "produto" | "suporte", arquivo: File, token: string, maxLado: number): Promise<string> {
  const blob = await reduzImagem(arquivo, maxLado);
  const form = new FormData();
  form.set("tipo", tipo);
  form.set("arquivo", new File([blob], "imagem", { type: blob.type }));
  const r = await fetch("/api/upload", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: form });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro ?? "Falha ao enviar a imagem.");
  return dados.url as string;
}
