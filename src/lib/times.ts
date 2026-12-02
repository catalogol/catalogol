import dados from "../data/times.json";

export type Time = { slug: string; nome: string; tipo: "clube" | "selecao"; liga: string; escudo: string | null };

const TIMES = dados as Time[];
export const TODOS_TIMES = TIMES;
export const LIGAS_PRINCIPAIS = ["Seleções", "Brasileirão", "Premier League", "La Liga", "Serie A", "Bundesliga", "Ligue 1", "Liga Portugal"];

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
const RUIDO = new Set(["fc", "ac", "cf", "sc", "afc", "as", "ss", "us", "ssc", "bc", "fk", "sk", "cd", "rc", "rcd", "ud", "sd", "ca", "de", "da", "do", "the", "club", "1", "fsv", "tsg", "sv", "vfl", "vfb", "ec", "se"]);

export function normaliza(s: string): string {
  return semAcento(s)
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((t) => t && !RUIDO.has(t))
    .join(" ");
}

// Nomes que o importador gera (ou o fornecedor usa) e que diferem do nome do escudo.
const APELIDOS: Record<string, string> = {
  "inter milao": "inter milan",
  "inter milan": "inter milan",
  "milan": "ac milan",
  "bayern munique": "bayern munich",
  "bayern": "bayern munich",
  "psg": "paris saint germain",
  "m u": "manchester united",
  "man united": "manchester united",
  "man city": "manchester city",
  "atletico madrid": "atletico de madrid",
  "tottenham": "tottenham hotspur",
  "wolves": "wolverhampton wanderers",
  "newcastle": "newcastle united",
  "west ham": "west ham united",
  "leverkusen": "bayer 04 leverkusen",
  "dortmund": "borussia dortmund",
  "usa": "estados unidos",
  "eua": "estados unidos",
  "germany": "alemanha", "spain": "espanha", "france": "franca", "england": "inglaterra", "italy": "italia",
  "netherlands": "holanda", "brazil": "brasil", "japan": "japao", "mexico": "mexico", "colombia": "colombia",
  "uruguay": "uruguai", "belgium": "belgica", "croatia": "croacia", "morocco": "marrocos", "turkey": "turquia",
  "south korea": "coreia sul", "korea": "coreia sul",
};

const indice = new Map<string, Time>();
for (const t of TIMES) indice.set(normaliza(t.nome), t);

/** Acha o escudo padronizado de um time pelo nome do produto. Devolve null se não houver. */
export function achaTime(nome: string | null | undefined): Time | null {
  if (!nome) return null;
  let chave = normaliza(nome);
  chave = APELIDOS[chave] ?? chave;
  const exato = indice.get(normaliza(chave)) ?? indice.get(chave);
  if (exato) return exato;
  // Todos os termos do nome do produto aparecem no nome do escudo (ex.: "Arsenal" ⊂ "Arsenal FC"), se for único.
  const termos = chave.split(" ");
  if (termos.join("").length < 4) return null;
  const candidatos = TIMES.filter((t) => {
    const n = normaliza(t.nome).split(" ");
    return termos.every((x) => n.includes(x));
  });
  return candidatos.length === 1 ? candidatos[0] : null;
}

export function iniciais(nome: string): string {
  const partes = semAcento(nome).replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter((p) => p && !RUIDO.has(p.toLowerCase()));
  if (partes.length === 0) return "?";
  return (partes.length === 1 ? partes[0].slice(0, 3) : partes.slice(0, 3).map((p) => p[0]).join("")).toUpperCase();
}

/** Ordem das abas "Compre por Time". */
const ORDEM_LIGAS = ["Seleções", "Brasileirão", "Premier League", "La Liga", "Serie A", "Bundesliga", "Ligue 1", "Liga Portugal"];
export function ordenaLigas(ligas: string[]): string[] {
  const resto = ligas.filter((l) => !ORDEM_LIGAS.includes(l)).sort((a, b) => a.localeCompare(b));
  return [...ORDEM_LIGAS.filter((l) => ligas.includes(l)), ...resto];
}
