/** Identificador anônimo do visitante neste navegador (para presença, carrinho abandonado e métricas). */
export function idVisitante(): string {
  try {
    let v = localStorage.getItem("catalogol:visitante");
    if (!v || v.length < 8) {
      v = crypto.randomUUID();
      localStorage.setItem("catalogol:visitante", v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}
