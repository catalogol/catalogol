export type Medidas = { tamanhos: string[]; linhas: { nome: string; valores: string[] }[]; obs: string };

export const MEDIDAS_PADRAO: Medidas = {
  tamanhos: ["P", "M", "G", "GG"],
  linhas: [
    { nome: "Largura (cm)", valores: ["", "", "", ""] },
    { nome: "Comprimento (cm)", valores: ["", "", "", ""] },
  ],
  obs: "",
};

/** Aceita o jsonb salvo e devolve algo seguro para tela. Retorna null se não houver nada preenchido. */
export function lerMedidas(v: unknown): Medidas | null {
  if (!v || typeof v !== "object") return null;
  const m = v as Partial<Medidas>;
  const tamanhos = Array.isArray(m.tamanhos) ? m.tamanhos.map((t) => String(t).slice(0, 12)).slice(0, 12) : [];
  const linhas = (Array.isArray(m.linhas) ? m.linhas : []).slice(0, 15).map((l) => ({
    nome: String(l?.nome ?? "").slice(0, 40),
    valores: tamanhos.map((_, i) => String(l?.valores?.[i] ?? "").slice(0, 12)),
  }));
  const obs = String(m.obs ?? "").slice(0, 400);
  const temDado = tamanhos.length > 0 && linhas.some((l) => l.nome && l.valores.some(Boolean));
  return temDado ? { tamanhos, linhas, obs } : null;
}
