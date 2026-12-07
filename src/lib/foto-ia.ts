import { parseTitulo } from "./yupoo/parse-title";

export type LeituraFoto = {
  ehCamisa: boolean;
  time: string | null;
  temporada: string | null;
  modelo: "Home" | "Away" | "Third" | "Goleiro" | "Treino" | "Agasalho" | null;
  categoria: "Torcedor" | "Jogador" | "Feminino" | "Infantil" | "Retrô" | "Treino" | "Agasalho" | "Goleiro" | null;
  mangaLonga: boolean;
  confianca: number;
};

const MODELOS = ["Home", "Away", "Third", "Goleiro", "Treino", "Agasalho"] as const;
const CATEGORIAS = ["Torcedor", "Jogador", "Feminino", "Infantil", "Retrô", "Treino", "Agasalho", "Goleiro"] as const;

const PROMPT = `Você ajuda um lojista a cadastrar camisas de time (futebol e outros esportes). Olhe a foto e identifique a camisa pelo que está visível: escudo, patrocinadores, fabricante e cores.
Responda SOMENTE com um JSON, sem texto fora dele:
{"eh_camisa": true|false, "time": "nome do clube ou seleção em português, ou null", "temporada": "24/25 ou 2024 ou 1998, ou null", "modelo": "Home|Away|Third|Goleiro|Treino|Agasalho|null", "categoria": "Torcedor|Jogador|Feminino|Infantil|Retrô|Treino|Agasalho|Goleiro", "manga_longa": true|false, "confianca": 0 a 1}
Regras: não invente. Se não tiver certeza do time ou da temporada, use null e baixe a confiança. "Retrô" é para camisas de temporadas antigas. Se a foto não for de uma camisa, use eh_camisa false.`;

function numero(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}
function texto(v: unknown): string | null {
  return typeof v === "string" && v.trim() && v.trim().toLowerCase() !== "null" ? v.trim().slice(0, 80) : null;
}

/** Lê o JSON que o modelo devolve (tolera texto em volta e valores fora da lista). */
export function interpretaResposta(bruto: string): LeituraFoto {
  const m = bruto.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("A IA não devolveu uma resposta válida.");
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(m[0]);
  } catch {
    throw new Error("A IA não devolveu uma resposta válida.");
  }
  const modelo = MODELOS.find((x) => x.toLowerCase() === String(o.modelo ?? "").toLowerCase()) ?? null;
  const categoria = CATEGORIAS.find((x) => x.toLowerCase() === String(o.categoria ?? "").toLowerCase()) ?? null;
  return {
    ehCamisa: o.eh_camisa !== false,
    time: texto(o.time),
    temporada: texto(o.temporada),
    modelo,
    categoria,
    mangaLonga: o.manga_longa === true,
    confianca: numero(o.confianca),
  };
}

/** Pergunta à IA (Claude) que camisa é essa. A imagem deve ser JPEG pequena (até ~1024 px). */
export async function leCamisaPorFoto(jpeg: Buffer): Promise<LeituraFoto> {
  const chave = process.env.ANTHROPIC_API_KEY;
  if (!chave) throw new Error("O cadastro por foto ainda não foi ativado na plataforma (falta ANTHROPIC_API_KEY).");
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": chave, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODELO_FOTO || "claude-haiku-5-5",
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } },
            { type: "text", text: PROMPT },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(40000),
  });
  if (!r.ok) throw new Error(r.status === 429 ? "Muitas fotos de uma vez. Tente de novo em instantes." : `A IA não respondeu (${r.status}).`);
  const j = (await r.json()) as { content?: { type: string; text?: string }[] };
  const t = j.content?.find((c) => c.type === "text")?.text ?? "";
  return interpretaResposta(t);
}

const MODELO_EN: Record<string, string> = { Home: "Home", Away: "Away", Third: "Third", Goleiro: "Goalkeeper", Treino: "Training", Agasalho: "Jacket" };

/** Monta o nome, o time, a categoria etc. no mesmo padrão do importador do Yupoo. */
export function produtoDaLeitura(l: LeituraFoto) {
  const partes: string[] = [];
  if (l.time) partes.push(l.time);
  if (l.temporada) partes.push(l.temporada);
  if (l.modelo) partes.push(MODELO_EN[l.modelo]);
  if (l.categoria === "Retrô") partes.push("Retro");
  if (l.categoria === "Jogador") partes.push("Player Version");
  if (l.categoria === "Feminino") partes.push("Women");
  if (l.categoria === "Infantil") partes.push("Kids");
  if (l.mangaLonga) partes.push("Long Sleeve");
  partes.push("Jersey");
  const p = parseTitulo(partes.join(" "));
  const identificada = !!l.time && l.confianca >= 0.5;
  return {
    nome: l.time ? p.nome : "Camisa sem identificação",
    time: l.time ? p.time : null,
    temporada: p.temporada,
    modelo: p.modelo,
    categoria: l.categoria === "Treino" || l.categoria === "Agasalho" || l.categoria === "Goleiro" ? l.categoria : p.categoria,
    identificada,
  };
}

export { DESCRICAO_PADRAO, descricaoPadrao } from "./cadastro-foto";
