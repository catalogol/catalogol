// Converte o título em inglês do álbum do Yupoo em dados do produto.
// Ex.: "Vasco da Gama 26/27 Third Away Jersey S-4XL"

export type ProdutoParseado = {
  tituloOriginal: string;
  time: string;
  temporada: string | null;
  modelo: string | null;
  categoria: string;
  tamanhos: string | null;
  nome: string;
};

const TIMES: Record<string, string> = {
  "sao paulo": "São Paulo",
  "gremio": "Grêmio",
  "atletico mineiro": "Atlético Mineiro",
  "atletico mg": "Atlético Mineiro",
  "atletico paranaense": "Athletico Paranaense",
  "vitoria": "Vitória",
  "ceara": "Ceará",
  "brazil": "Brasil",
  "germany": "Alemanha",
  "spain": "Espanha",
  "france": "França",
  "england": "Inglaterra",
  "italy": "Itália",
  "netherlands": "Holanda",
  "argentina": "Argentina",
  "portugal": "Portugal",
  "japan": "Japão",
  "mexico": "México",
  "colombia": "Colômbia",
  "uruguay": "Uruguai",
  "belgium": "Bélgica",
  "croatia": "Croácia",
  "real madrid": "Real Madrid",
  "barcelona": "Barcelona",
  "bayern munich": "Bayern de Munique",
  "manchester united": "Manchester United",
  "manchester city": "Manchester City",
  "inter milan": "Inter de Milão",
  "ac milan": "Milan",
  "psg": "PSG",
};

const MODELOS: [RegExp, string][] = [
  [/\bthird\b/i, "Third"],
  [/\bhome\b/i, "Home"],
  [/\baway\b/i, "Away"],
  [/\bgoalkeeper\b|\bgk\b/i, "Goleiro"],
  [/\btraining\b|\btrain\b/i, "Treino"],
  [/\bpre[- ]?match\b/i, "Pré-jogo"],
  [/\bwindbreaker\b|\bjacket\b|\btracksuit\b/i, "Agasalho"],
  [/\bspecial\b|\bcommemorative\b|\banniversary\b/i, "Edição especial"],
];

function limpa(s: string): string {
  return s.replace(/\s+/g, " ").replace(/[\-_/]+$/g, "").trim();
}

function traduzTime(bruto: string): string {
  const chave = bruto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
  if (TIMES[chave]) return TIMES[chave];
  // Primeira letra de cada palavra em maiúscula, mantendo siglas curtas
  return bruto
    .split(" ")
    .map((p) => {
      if (["da", "de", "do", "das", "dos", "e"].includes(p.toLowerCase())) return p.toLowerCase();
      return p.length <= 3 && p === p.toUpperCase() ? p : p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(" ");
}

export function parseTitulo(titulo: string): ProdutoParseado {
  let resto = limpa(titulo);

  // Tamanhos: "S-4XL", "S-XXL", "XS-3XL", "16-28" (infantil)
  let tamanhos: string | null = null;
  const mTam = resto.match(/\b(XS|S|M|L)\s*[-–]\s*(\d?XL|XXL)\b|\b(\d{2})\s*[-–]\s*(\d{2})\b$/i);
  if (mTam) {
    tamanhos = mTam[0].replace(/\s+/g, "").toUpperCase();
    resto = limpa(resto.replace(mTam[0], " "));
  }

  // Temporada: "26/27", "2026/27", "2026", ou ano de retrô "1998"
  let temporada: string | null = null;
  const mTemp = resto.match(/\b(\d{2}\/\d{2}|\d{4}\/\d{2,4}|\d{4})\b/);
  if (mTemp) temporada = mTemp[1];

  const retro = /\bretro\b|\bvintage\b/i.test(resto);
  const jogador = /\bplayer(s)?( version)?\b/i.test(resto);
  const feminino = /\bwomen(s)?\b|\bfemale\b|\blady\b/i.test(resto);
  const infantil = /\bkid(s)?\b|\bchild(ren)?\b|\byouth\b/i.test(resto);
  const mangaLonga = /\blong sleeve(s)?\b/i.test(resto);

  let modelo: string | null = null;
  for (const [re, nome] of MODELOS) {
    if (re.test(resto)) {
      modelo = nome;
      break;
    }
  }
  // "Third Away" no Yupoo significa terceira camisa: "Third" tem prioridade sobre "Away".

  // O time é o texto antes da temporada, ou antes das palavras de modelo
  let time = resto;
  if (mTemp && mTemp.index !== undefined) {
    time = resto.slice(0, mTemp.index);
  } else {
    const corte = resto.search(/\b(home|away|third|goalkeeper|training|jersey|retro|vintage|kids?|women'?s?)\b/i);
    if (corte > 0) time = resto.slice(0, corte);
  }
  time = limpa(time.replace(/\b(retro|vintage)\b/gi, ""));
  if (!time) time = limpa(resto.replace(/\bjersey\b/gi, ""));
  const timePt = traduzTime(time);

  let categoria = "Torcedor";
  if (retro) categoria = "Retrô";
  else if (infantil) categoria = "Infantil";
  else if (feminino) categoria = "Feminino";
  else if (jogador) categoria = "Jogador";
  else if (modelo === "Treino" || modelo === "Pré-jogo") categoria = "Treino";
  else if (modelo === "Agasalho") categoria = "Agasalho";
  else if (modelo === "Goleiro") categoria = "Goleiro";

  const partes = [timePt];
  if (modelo) partes.push(modelo);
  if (temporada) partes.push(temporada);
  if (mangaLonga) partes.push("Manga longa");
  if (retro) partes.push("Retrô");
  if (jogador) partes.push("Versão jogador");
  if (feminino) partes.push("Feminina");
  if (infantil) partes.push("Infantil");

  return {
    tituloOriginal: titulo,
    time: timePt,
    temporada,
    modelo,
    categoria,
    tamanhos,
    nome: partes.join(" "),
  };
}
