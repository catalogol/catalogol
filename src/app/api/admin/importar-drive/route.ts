import sharp from "sharp";
import convert from "heic-convert";
import { clienteAdmin } from "@/lib/supabase/admin";
import { clienteDoLojista, idDoUsuario } from "@/lib/supabase-token";
import { sobeFoto } from "@/lib/r2";

export const maxDuration = 60;

type Item = { fotos: string[]; nome: string; time_nome?: string; temporada?: string; modelo?: string; categoria?: string; tamanhos?: string };

async function souAdmin(request: Request) {
  const u = clienteDoLojista(request);
  if (!u || !(await idDoUsuario(request))) return false;
  const { data } = await u.rpc("eh_admin");
  return data === true;
}

/** Baixa um arquivo público do Drive e devolve um JPG (converte HEIC) de no máximo 1600 px. */
async function fotoDoDrive(id: string): Promise<Buffer> {
  const r = await fetch(`https://drive.usercontent.google.com/download?id=${encodeURIComponent(id)}&export=download&confirm=t`, { redirect: "follow" });
  if (!r.ok) throw new Error(`Drive respondeu ${r.status}`);
  let buf: Buffer = Buffer.from(await r.arrayBuffer());
  if (buf.length < 1000 || buf.subarray(0, 15).toString("latin1").toLowerCase().includes("<!doctype")) throw new Error("O Drive não liberou o arquivo (link não público?)");
  const marca = buf.subarray(4, 12).toString("latin1");
  if (marca.startsWith("ftyp") && /heic|heix|hevc|mif1|msf1|heif/.test(buf.subarray(8, 16).toString("latin1"))) {
    buf = Buffer.from(await convert({ buffer: buf, format: "JPEG", quality: 0.92 }));
  }
  return sharp(buf, { failOn: "none" }).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 86 }).toBuffer();
}

/**
 * Importação em lote a partir do Drive, só para o administrador. Cada item vira um produto (preço "Consulte")
 * com as fotos baixadas do Drive e guardadas no R2. Repetir o mesmo item não duplica (csv_id = drive:<primeira foto>).
 */
export async function POST(request: Request) {
  if (!(await souAdmin(request))) return Response.json({ erro: "Sem acesso." }, { status: 403 });
  const c = (await request.json().catch(() => null)) as { slug?: string; itens?: Item[] } | null;
  if (!c?.slug || !Array.isArray(c.itens) || c.itens.length === 0) return Response.json({ erro: "Envie slug e itens." }, { status: 400 });
  const db = clienteAdmin();
  const { data: loja } = await db.from("lojas").select("id,slug").eq("slug", c.slug).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });

  const resultados: { nome: string; ok: boolean; erro?: string; repetido?: boolean }[] = [];
  for (const it of c.itens.slice(0, 6)) {
    const nome = String(it.nome ?? "").trim();
    try {
      if (!nome || !Array.isArray(it.fotos) || it.fotos.length === 0) throw new Error("Item sem nome ou foto.");
      const csv = `drive:${it.fotos[0]}`;
      const { data: ja } = await db.from("produtos").select("id").eq("loja_id", loja.id).eq("csv_id", csv).maybeSingle();
      if (ja) { resultados.push({ nome, ok: true, repetido: true }); continue; }
      const urls: string[] = [];
      for (const [i, f] of it.fotos.slice(0, 6).entries()) {
        const jpg = await fotoDoDrive(f);
        urls.push(await sobeFoto(`${loja.id}/drive-${f.slice(0, 12)}-${i}-${Date.now().toString(36)}`, jpg, "image/jpeg"));
      }
      const { data: p, error } = await db
        .from("produtos")
        .insert({ loja_id: loja.id, csv_id: csv, nome, time_nome: it.time_nome || null, temporada: it.temporada || null, modelo: it.modelo || null, categoria: it.categoria || null, tamanhos: it.tamanhos || null, preco: null, ativo: true })
        .select("id")
        .single();
      if (error || !p) throw new Error(error?.message ?? "Não criou o produto.");
      const { error: ef } = await db.from("produto_fotos").insert(urls.map((url, ordem) => ({ produto_id: p.id, loja_id: loja.id, url, ordem })));
      if (ef) {
        await db.from("produtos").delete().eq("id", p.id);
        throw new Error(ef.message);
      }
      resultados.push({ nome, ok: true });
    } catch (e) {
      resultados.push({ nome, ok: false, erro: e instanceof Error ? e.message : "Falha." });
    }
  }
  return Response.json({ resultados });
}
