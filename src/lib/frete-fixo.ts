import { clienteAdmin } from "./supabase/admin";
import type { OpcaoFrete } from "./frete";

export const REGIOES = [
  { id: "norte", nome: "Norte", ufs: ["AC", "AP", "AM", "PA", "RO", "RR", "TO"] },
  { id: "nordeste", nome: "Nordeste", ufs: ["AL", "BA", "CE", "MA", "PB", "PE", "PI", "RN", "SE"] },
  { id: "centro-oeste", nome: "Centro-Oeste", ufs: ["DF", "GO", "MT", "MS"] },
  { id: "sudeste", nome: "Sudeste", ufs: ["ES", "MG", "RJ", "SP"] },
  { id: "sul", nome: "Sul", ufs: ["PR", "RS", "SC"] },
] as const;
export const TODAS_UFS = REGIOES.flatMap((r) => r.ufs).sort();

export type Regra = { ativo?: boolean; valor?: number | null; prazo?: number | null };
export type ConfigFixo = {
  ativo: boolean; nome: string; modo: "brasil" | "regioes";
  valor_unico: number | null; prazo_unico: number | null;
  regioes: Record<string, Regra>; estados: Record<string, Regra>; gratis_acima: number | null;
};

// Faixas de CEP por estado (5 primeiros dígitos).
const FAIXAS: [number, number, string][] = [
  [1000, 19999, "SP"], [20000, 28999, "RJ"], [29000, 29999, "ES"], [30000, 39999, "MG"], [40000, 48999, "BA"], [49000, 49999, "SE"],
  [50000, 56999, "PE"], [57000, 57999, "AL"], [58000, 58999, "PB"], [59000, 59999, "RN"], [60000, 63999, "CE"], [64000, 64999, "PI"],
  [65000, 65999, "MA"], [66000, 68899, "PA"], [68900, 68999, "AP"], [69000, 69299, "AM"], [69300, 69399, "RR"], [69400, 69899, "AM"],
  [69900, 69999, "AC"], [70000, 72799, "DF"], [72800, 72999, "GO"], [73000, 73699, "DF"], [73700, 76799, "GO"], [76800, 76999, "RO"],
  [77000, 77995, "TO"], [78000, 78899, "MT"], [78900, 78999, "RO"], [79000, 79999, "MS"], [80000, 87999, "PR"], [88000, 89999, "SC"], [90000, 99999, "RS"],
];
export function ufDoCep(cep: string): string | null {
  const n = Number(cep.replace(/\D/g, "").slice(0, 5));
  if (!Number.isFinite(n)) return null;
  return FAIXAS.find(([a, b]) => n >= a && n <= b)?.[2] ?? null;
}
export const regiaoDaUf = (uf: string) => REGIOES.find((r) => (r.ufs as readonly string[]).includes(uf))?.id ?? null;

const arred = (n: number) => Math.round(n * 100) / 100;

export async function configFixo(lojaId: string): Promise<ConfigFixo | null> {
  const { data } = await clienteAdmin().from("lojas_frete_fixo").select("ativo,nome,modo,valor_unico,prazo_unico,regioes,estados,gratis_acima").eq("loja_id", lojaId).maybeSingle();
  if (!data) return null;
  return { ...data, valor_unico: data.valor_unico != null ? Number(data.valor_unico) : null, gratis_acima: data.gratis_acima != null ? Number(data.gratis_acima) : null } as ConfigFixo;
}

/** Opção de frete fixo para um CEP (ou null se a loja não entrega naquela região). */
export function opcaoFixa(cfg: ConfigFixo, cep: string, liquido: number | null): OpcaoFrete | null {
  if (!cfg.ativo) return null;
  const uf = ufDoCep(cep);
  let valor: number | null | undefined = cfg.valor_unico;
  let prazo: number | null | undefined = cfg.prazo_unico;
  if (cfg.modo === "regioes") {
    const reg = uf ? cfg.regioes?.[regiaoDaUf(uf) ?? ""] : undefined;
    if (!reg || reg.ativo === false || reg.valor == null) {
      valor = null;
    } else { valor = reg.valor; prazo = reg.prazo ?? cfg.prazo_unico; }
  }
  const est = uf ? cfg.estados?.[uf] : undefined;
  if (est) {
    if (est.ativo === false) return null;
    if (est.valor != null) valor = est.valor;
    if (est.prazo != null) prazo = est.prazo;
  }
  if (valor == null || !(valor >= 0)) return null;
  const gratis = cfg.gratis_acima != null && liquido != null && liquido >= cfg.gratis_acima;
  return { id: "fixo", nome: cfg.nome || "Frete fixo", empresa: "", preco: gratis ? 0 : arred(valor), prazo: prazo ?? null };
}
