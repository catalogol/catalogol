import * as cheerio from "cheerio";

// O Yupoo só entrega as fotos com o Referer do próprio site, por isso tudo passa por aqui.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export type AlbumResumo = { id: string; titulo: string; url: string; capa: string | null };
export type AlbumCompleto = { id: string; titulo: string; fotos: string[]; capaAchada: boolean };

function baseDe(url: string): URL {
  const u = new URL(url);
  if (!u.hostname.endsWith(".yupoo.com")) throw new Error("O link precisa ser de um Yupoo (…yupoo.com).");
  return u;
}

async function baixaHtml(url: string): Promise<string> {
  const origem = baseDe(url).origin;
  const r = await fetch(url, { headers: { "User-Agent": UA, Referer: origem + "/" }, cache: "no-store" });
  if (!r.ok) throw new Error(`Yupoo respondeu ${r.status} em ${url}`);
  return r.text();
}

function absoluta(src: string | undefined, base: string): string | null {
  if (!src) return null;
  if (src.startsWith("//")) return "https:" + src;
  if (src.startsWith("http")) return src;
  return new URL(src, base).toString();
}

/** Lista os álbuns de uma página da galeria (ex.: …/albums?tab=gallery&page=2). */
export async function listaAlbuns(urlGaleria: string, pagina = 1): Promise<{ albuns: AlbumResumo[]; temMais: boolean }> {
  const u = baseDe(urlGaleria);
  u.pathname = "/albums";
  u.searchParams.set("tab", "gallery");
  u.searchParams.set("page", String(pagina));
  const html = await baixaHtml(u.toString());
  const $ = cheerio.load(html);
  const albuns: AlbumResumo[] = [];
  $("a.album__main").each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const id = href.match(/\/albums\/(\d+)/)?.[1];
    if (!id) return;
    const img = $(el).find("img").first();
    const titulo = ($(el).attr("title") || img.attr("alt") || $(el).text()).trim();
    albuns.push({
      id,
      titulo,
      url: absoluta(href, u.origin) as string,
      capa: absoluta(img.attr("data-origin-src") || img.attr("data-src") || img.attr("src"), u.origin),
    });
  });
  // A paginação do Yupoo só mostra uma janela de páginas, então o link "page=N+1" nem sempre existe.
  // Enquanto a página trouxer álbuns, assumimos que pode haver mais; quem chama para quando vier vazia ou repetida.
  return { albuns, temMais: albuns.length > 0 };
}

const MINIATURAS = new Set(["small", "medium", "square", "thumb", "big"]);

function idDaFoto(url: string): string | null {
  const partes = new URL(url).pathname.split("/").filter(Boolean);
  return partes.length >= 2 ? partes[partes.length - 2] : null;
}

function ehMiniatura(url: string): boolean {
  const arquivo = new URL(url).pathname.split("/").pop() ?? "";
  return MINIATURAS.has(arquivo.replace(/\.[a-z0-9]+$/i, ""));
}

/**
 * Tira as fotos do HTML de um álbum: uma por foto (versão grande, sem miniaturas repetidas)
 * e com a capa do álbum em primeiro, porque o fornecedor define como capa a foto da frente.
 */
export function extraiFotos(
  html: string,
  origem: string,
  capaReserva?: string | null,
): { titulo: string; fotos: string[]; capaAchada: boolean } {
  const $ = cheerio.load(html);
  const titulo = ($(".showalbumheader__gallerytitle").first().text() || $("title").text().split("|")[0]).trim();

  const porId = new Map<string, string>();
  $(".showalbum__children img").each((_, el) => {
    const src = absoluta($(el).attr("data-origin-src") || $(el).attr("data-src") || $(el).attr("src"), origem);
    if (!src) return;
    const id = idDaFoto(src);
    if (!id) return;
    const atual = porId.get(id);
    if (!atual || (ehMiniatura(atual) && !ehMiniatura(src))) porId.set(id, src);
  });

  let fotos = [...porId.values()];
  const candidatas = [$('meta[property="og:image"]').attr("content"), capaReserva ?? undefined]
    .map((c) => absoluta(c, origem))
    .filter((c): c is string => !!c);
  let capaAchada = false;
  for (const c of candidatas) {
    const idCapa = idDaFoto(c);
    if (idCapa && porId.has(idCapa)) {
      const urlCapa = porId.get(idCapa)!;
      fotos = [urlCapa, ...fotos.filter((f) => f !== urlCapa)];
      capaAchada = true;
      break;
    }
  }
  return { titulo, fotos, capaAchada };
}

/** Abre um álbum e devolve o título e as fotos em alta resolução (capa primeiro). */
export async function leAlbum(urlAlbum: string, capaReserva?: string | null): Promise<AlbumCompleto> {
  const u = baseDe(urlAlbum);
  const id = u.pathname.match(/\/albums\/(\d+)/)?.[1];
  if (!id) throw new Error("Link de álbum inválido.");
  const html = await baixaHtml(u.toString());
  return { id, ...extraiFotos(html, u.origin, capaReserva) };
}

/** Baixa uma foto com o Referer certo. */
export async function baixaFoto(urlFoto: string, referer: string): Promise<{ dados: Buffer; tipo: string }> {
  const r = await fetch(urlFoto, { headers: { "User-Agent": UA, Referer: referer }, cache: "no-store" });
  if (!r.ok) throw new Error(`Foto bloqueada (${r.status}): ${urlFoto}`);
  const tipo = r.headers.get("content-type") || "image/jpeg";
  return { dados: Buffer.from(await r.arrayBuffer()), tipo };
}

/** Confere se um álbum ainda existe no Yupoo. `null` = não deu para saber (erro de rede, bloqueio...): nesse caso nada é removido. */
export async function albumExiste(origem: string, id: string): Promise<boolean | null> {
  try {
    const r = await fetch(`${origem}/albums/${id}`, { headers: { "User-Agent": UA, Referer: origem + "/" }, cache: "no-store", redirect: "follow" });
    if (r.status === 404 || r.status === 410) return false;
    if (!r.ok) return null;
    const html = await r.text();
    return /showalbum__children|showalbumheader/.test(html);
  } catch {
    return null;
  }
}
