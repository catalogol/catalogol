import { achaTime } from "../times";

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
  "internazionale milano": "Inter de Milão",
  "internazionale": "Inter de Milão",
  "inter": "Inter de Milão",
  "paris saint germain": "PSG",
  "paris saint-germain": "PSG",
  "sporting cp": "Sporting",
  "sporting lisbon": "Sporting",
  "juventus": "Juventus",
  "liverpool": "Liverpool",
  "chelsea": "Chelsea",
  "arsenal": "Arsenal",
  "tottenham hotspur": "Tottenham",
  "atletico madrid": "Atlético de Madrid",
  "atletico de madrid": "Atlético de Madrid",
  "borussia dortmund": "Borussia Dortmund",
  "ajax": "Ajax",
  "napoli": "Napoli",
  "roma": "Roma",
  "benfica": "Benfica",
  "porto": "Porto",
  "flamengo": "Flamengo",
  "palmeiras": "Palmeiras",
  "corinthians": "Corinthians",
  "santos": "Santos",
  "fluminense": "Fluminense",
  "vasco": "Vasco da Gama",
  "botafogo": "Botafogo",
  "cruzeiro": "Cruzeiro",
  "internacional": "Internacional",
  "usa": "Estados Unidos",
  "south korea": "Coreia do Sul",
  "korea": "Coreia do Sul",
  "turkey": "Turquia",
  "morocco": "Marrocos",
  "sweden": "Suécia",
  "switzerland": "Suíça",
  "denmark": "Dinamarca",
  "poland": "Polônia",
  "scotland": "Escócia",
  "wales": "País de Gales",
  "ireland": "Irlanda",
  "ghana": "Gana",
  "nigeria": "Nigéria",
  "cameroon": "Camarões",
  "senegal": "Senegal",
  "chile": "Chile",
  "peru": "Peru",
  "paraguay": "Paraguai",
  "ecuador": "Equador",
  "venezuela": "Venezuela",
  "greece": "Grécia",
  "norway": "Noruega",
  "russia": "Rússia",
  "china": "China",
  "australia": "Austrália",
  "canada": "Canadá",
};

const MODELOS: [RegExp, string][] = [
  [/\bthird\b/i, "Third"],
  [/\bhome\b/i, "Home"],
  [/\baway\b/i, "Away"],
  [/\bgoalkeeper\b|\bgk\b/i, "Goleiro"],
  [/\bwindbreaker\b|\bjacket\b|\btracksuit\b|\bsuit\b|\bhooded\b/i, "Agasalho"],
  [/\btraining\b|\btrain\b/i, "Treino"],
  [/\bpre[- ]?match\b/i, "Pré-jogo"],
  [/\bspecial\b|\bcommemorative\b|\banniversary\b/i, "Edição especial"],
];

function limpa(s: string): string {
  return s.replace(/\s+/g, " ").replace(/[\-_/]+$/g, "").trim();
}

function traduzTime(bruto: string): string {
  const base = bruto.split("/")[0].replace(/\./g, "");
  const norm = (x: string) =>
    x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();
  const semFc = norm(base).replace(/^(fc|ac|cf|sc|as|afc|ssc|ss|us|cd|ca)\s+/, "").replace(/\s+(fc|cf|sc|afc)$/, "");
  const chave = norm(base);
  if (TIMES[chave]) return TIMES[chave];
  if (TIMES[semFc]) return TIMES[semFc];
  const achado = achaTime(semFc) ?? achaTime(chave);
  if (achado) {
    const k = norm(achado.nome).replace(/^(fc|ac|cf|sc|as|afc|ssc|ss|us|cd|ca)\s+/, "");
    if (TIMES[norm(achado.nome)]) return TIMES[norm(achado.nome)];
    if (TIMES[k]) return TIMES[k];
  }
  // Primeira letra de cada palavra em maiúscula, mantendo siglas curtas
  return base
    .trim()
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

  // Temporada: "26/27", "2026/27", "2026", "2627" (26/27 sem barra) ou ano de retrô "1998"
  let temporada: string | null = null;
  let tokenTemp = "";
  const mTemp = resto.match(/\b(\d{2}\/\d{2}|\d{4}\/\d{2,4}|\d{4})\b/);
  if (mTemp) {
    tokenTemp = mTemp[1];
    const seg = tokenTemp.match(/^(\d{2})(\d{2})$/);
    temporada = seg && +seg[1] >= 23 && +seg[1] <= 29 && +seg[2] === +seg[1] + 1 ? `${seg[1]}/${seg[2]}` : tokenTemp;
  }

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

  // O time é o texto antes da temporada; se não houver (ex.: "2627 FC Barcelona Training..."), o que vem antes das palavras de modelo
  const limpaTime = (t: string) => limpa(t.replace(/\b(retro|vintage)\b/gi, "").replace(/\b\d{2,4}(\/\d{2,4})?\b/g, " "));
  let time = "";
  if (mTemp && mTemp.index !== undefined) time = limpaTime(resto.slice(0, mTemp.index));
  if (!time) {
    const semTemp = resto.split(tokenTemp).join(" ");
    const corte = semTemp.search(/\b(home|away|third|fourth|goalkeeper|gk|training|train|pre[- ]?match|jersey|jerseys|kit|suit|jacket|windbreaker|tracksuit|hooded|hoodie|set|kids?|women'?s?|player|fans?|version|special|commemorative|anniversary|long|sleeves?|concept|polo|vest|shorts)\b/i);
    time = limpaTime(corte > 0 ? semTemp.slice(0, corte) : semTemp);
    if (!time) time = limpaTime(semTemp.replace(/\bjersey\b/gi, ""));
  }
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
  if (/\bhooded\b|\bhoodie\b/i.test(resto)) partes.push("com capuz");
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
