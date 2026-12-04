import { achaTime } from "@/lib/times";

/** Yupoo do fornecedor parceiro da Catalogol (aparece visível para quem optar por usá-lo). */
export const FORNECEDOR_URL = "https://16620059194.x.yupoo.com/albums?tab=gallery";
export const FORNECEDOR_LIMITE = 1500;

const LIGAS_CLUBES = ["Brasileirão", "Premier League", "La Liga", "Serie A", "Bundesliga", "Ligue 1", "Liga Portugal"];

/** Clube das principais ligas (Brasileirão, Premier, La Liga, Serie A, Bundesliga, Ligue 1 e Liga Portugal). */
export function ehClubePrincipal(time: string | null | undefined): boolean {
  const t = achaTime(time);
  return !!t && t.tipo === "clube" && LIGAS_CLUBES.includes(t.liga);
}
