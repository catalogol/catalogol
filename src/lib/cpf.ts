import { createHmac } from "node:crypto";

export const soNumeros = (s: string) => s.replace(/\D/g, "");

/** Confere os dígitos verificadores do CPF. */
export function cpfValido(bruto: string): boolean {
  const c = soNumeros(bruto);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (n: number) => {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}

/** O CPF nunca é guardado: só uma "impressão digital" dele, suficiente para garantir uma conta por CPF. */
export const cpfHash = (cpf: string) => createHmac("sha256", process.env.CPF_PEPPER ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(soNumeros(cpf)).digest("hex");
