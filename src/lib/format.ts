export function brl(v: number | null | undefined): string {
  if (v == null) return "Consulte";
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function soDigitos(s: string): string {
  return s.replace(/\D/g, "");
}

/** Número para o wa.me: só dígitos e com o código do Brasil (55) quando vier sem. */
export function whatsappInternacional(s: string): string {
  const d = soDigitos(s);
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
}
