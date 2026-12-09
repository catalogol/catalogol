import { parseCsv } from "./parse";
import { parseTitulo } from "../yupoo/parse-title";

export type ProdutoCsv = {
  idExterno: string;
  nome: string;
  time: string | null;
  temporada: string | null;
  modelo: string | null;
  categoria: string;
  tamanhos: string | null;
  preco: number | null;
  precoAntigo: number | null;
  fotos: string[];
  ativo: boolean;
};
export type LeituraCsv = { plataforma: "shopify" | "nuvemshop"; produtos: ProdutoCsv[]; ignorados: number };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function precoDe(v: string | undefined): number | null {
  if (!v) return null;
  let s = v.replace(/[^\d.,-]/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

const TAM_ORDEM = ["PP", "XS", "P", "S", "M", "G", "L", "GG", "XL", "XXL", "2GG", "3G", "3XL", "XXXL", "4G", "4XL", "5G", "5XL"];
function tamanhosLista(vals: string[]): string | null {
  const u = [...new Set(vals.map((v) => v.trim().toUpperCase()).filter((v) => v && !ehValorPersonalizacao(v)))];
  if (!u.length) return null;
  const idx = (t: string) => { const i = TAM_ORDEM.indexOf(t); return i < 0 ? 999 : i; };
  return u.sort((a, b) => idx(a) - idx(b) || a.localeCompare(b, undefined, { numeric: true })).join(",");
}

function ehNomeTamanho(nome: string) {
  const n = norm(nome);
  return !/personaliz/.test(n) && /tamanho|size|talla|numero|tam\b/.test(n);
}

/** Valores de personalização que às vezes vêm misturados na própria opção de tamanho. */
function ehValorPersonalizacao(valor: string) {
  return /personaliz|^(nao|sim)$|^(com |sem )?(nome|numero)\b/.test(norm(valor));
}

/** Categoria a partir do nome em português (o parser do Yupoo só entende inglês). */
function categoriaPt(nome: string, padrao: string): string {
  const n = norm(nome);
  if (/\b(retro|vintage)\b/.test(n)) return "Retrô";
  if (/\b(infantil|kids?|crianca)\b/.test(n)) return "Infantil";
  if (/\b(feminin[ao]|baby look|babylook)\b/.test(n)) return "Feminino";
  if (/\b(jogador|player)\b/.test(n)) return "Jogador";
  if (/\b(agasalho|jaqueta|corta vento)\b/.test(n)) return "Agasalho";
  if (/\b(treino|training)\b/.test(n)) return "Treino";
  if (/\b(goleiro)\b/.test(n)) return "Goleiro";
  return padrao;
}

export function leCsvProdutos(texto: string): LeituraCsv {
  const linhas = parseCsv(texto);
  if (linhas.length < 2) throw new Error("O arquivo está vazio.");
  const cab = linhas[0].map(norm);
  const col = (...nomes: string[]) => { for (const n of nomes) { const i = cab.indexOf(norm(n)); if (i >= 0) return i; } return -1; };
  const shopify = col("Handle") >= 0 && col("Variant Price") >= 0;
  const nuvem = col("Identificador de URL") >= 0 && col("Nome") >= 0;
  if (!shopify && !nuvem) throw new Error("Não reconheci o arquivo. Use a exportação de produtos da Shopify ou da Nuvemshop (CSV).");

  const mapa = new Map<string, ProdutoCsv & { _tam: string[]; _fotos: [number, string][] }>();
  let ignorados = 0;
  // o nome da opção só vem na primeira linha de cada produto: guarda para as linhas seguintes
  const nomesOpcao = new Map<string, string[]>();
  const get = (l: string[], i: number) => (i >= 0 ? (l[i] ?? "").trim() : "");

  if (shopify) {
    const cH = col("Handle"), cT = col("Title"), cType = col("Type"), cTags = col("Tags"), cSt = col("Status"), cPub = col("Published");
    const cPr = col("Variant Price"), cCmp = col("Variant Compare At Price"), cImg = col("Image Src"), cPos = col("Image Position");
    const opts = [1, 2, 3].map((n) => ({ nome: col(`Option${n} Name`), valor: col(`Option${n} Value`) }));
    let atual = "";
    for (const l of linhas.slice(1)) {
      const handle = get(l, cH) || atual;
      if (!handle) continue;
      atual = handle;
      let p = mapa.get(handle);
      if (!p) {
        const titulo = get(l, cT);
        if (!titulo) { ignorados++; continue; }
        const pa = parseTitulo(titulo);
        const status = norm(get(l, cSt));
        p = { idExterno: handle, nome: titulo.replace(/\s+/g, " "), time: pa.time || null, temporada: pa.temporada, modelo: pa.modelo, categoria: categoriaPt(titulo, pa.categoria), tamanhos: null, preco: null, precoAntigo: null, fotos: [], ativo: status ? status === "active" : true, _tam: [], _fotos: [] };
        const tipo = get(l, cType) || get(l, cTags).split(",")[0]?.trim();
        if (tipo && p.categoria === "Torcedor" && tipo.length <= 20 && !/\d/.test(tipo) && !/camisa|jersey|shirt|conjunto|kit/i.test(tipo)) p.categoria = tipo;
        void cPub;
        mapa.set(handle, p);
      }
      const pr = precoDe(get(l, cPr));
      if (pr && (p.preco == null || pr < p.preco)) { p.preco = pr; p.precoAntigo = precoDe(get(l, cCmp)); }
      const nomes = nomesOpcao.get(handle) ?? [];
      opts.forEach((o, i) => {
        const nome = get(l, o.nome) || nomes[i] || "";
        nomes[i] = nome;
        if (nome && ehNomeTamanho(nome) && get(l, o.valor)) p._tam.push(get(l, o.valor));
      });
      nomesOpcao.set(handle, nomes);
      const img = get(l, cImg);
      if (img && /^https?:\/\//i.test(img)) p._fotos.push([Number(get(l, cPos)) || p._fotos.length + 1, img]);
    }
  } else {
    const cId = col("Identificador de URL"), cNome = col("Nome"), cCat = col("Categorias"), cMostra = col("Mostrar na loja");
    const cPr = col("Preço", "Preco"), cPromo = col("Preço promocional", "Preco promocional"), cImg = col("URL da imagem", "Imagem");
    const cSku = col("SKU");
    const opts = [1, 2, 3].map((n) => ({ nome: col(`Nome da propriedade ${n}`, `Propriedade ${n}`), valor: col(`Valor da propriedade ${n}`) }));
    let atual = "";
    for (const l of linhas.slice(1)) {
      const id = get(l, cId) || atual;
      if (!id) continue;
      atual = id;
      let p = mapa.get(id);
      if (!p) {
        const nome = get(l, cNome);
        if (!nome) { ignorados++; continue; }
        const pa = parseTitulo(nome);
        const cat = get(l, cCat).split(/[,>]/)[0]?.trim();
        p = { idExterno: id, nome: nome.replace(/\s+/g, " "), time: pa.time || null, temporada: pa.temporada, modelo: pa.modelo, categoria: categoriaPt(nome, pa.categoria), tamanhos: null, preco: null, precoAntigo: null, fotos: [], ativo: cMostra >= 0 ? !/^(nao|no|false|0)$/i.test(norm(get(l, cMostra))) : true, _tam: [], _fotos: [] };
        if (cat && p.categoria === "Torcedor" && cat.length <= 20 && !/\d/.test(cat) && !/camisa|conjunto|kit/i.test(cat)) p.categoria = cat;
        void cSku;
        mapa.set(id, p);
      }
      const base = precoDe(get(l, cPr));
      const promo = precoDe(get(l, cPromo));
      const efetivo = promo && base && promo < base ? promo : base;
      if (efetivo && (p.preco == null || efetivo < p.preco)) { p.preco = efetivo; p.precoAntigo = promo && base && promo < base ? base : null; }
      const nomes = nomesOpcao.get(id) ?? [];
      opts.forEach((o, i) => {
        const nomeOpcao = get(l, o.nome) || nomes[i] || "";
        nomes[i] = nomeOpcao;
        if (nomeOpcao && ehNomeTamanho(nomeOpcao) && get(l, o.valor)) p._tam.push(get(l, o.valor));
      });
      nomesOpcao.set(id, nomes);
      const img = get(l, cImg);
      if (img) for (const u of img.split(/[\s,|]+/)) if (/^https?:\/\//i.test(u)) p._fotos.push([p._fotos.length + 1, u]);
    }
  }

  const produtos = [...mapa.values()].map(({ _tam, _fotos, ...p }) => {
    const vistos = new Set<string>();
    const fotos = _fotos.sort((a, b) => a[0] - b[0]).map((f) => f[1]).filter((u) => (vistos.has(u) ? false : (vistos.add(u), true)));
    return { ...p, tamanhos: tamanhosLista(_tam), fotos };
  });
  return { plataforma: shopify ? "shopify" : "nuvemshop", produtos, ignorados };
}
