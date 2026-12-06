import { z } from "zod";
import { clienteDoLojista } from "@/lib/supabase-token";
import { sobeFoto } from "@/lib/r2";
import { ehFotoDeProduto } from "@/lib/yupoo/foto-valida";

export const maxDuration = 60;

const corpo = z.object({
  lojaId: z.string().uuid(),
  idExterno: z.string().min(1).max(200),
  nome: z.string().min(1).max(200),
  time: z.string().max(80).nullish(),
  temporada: z.string().max(20).nullish(),
  modelo: z.string().max(40).nullish(),
  categoria: z.string().max(40),
  tamanhos: z.string().max(80).nullish(),
  preco: z.number().positive().max(100000).nullish(),
  precoAntigo: z.number().positive().max(100000).nullish(),
  fotos: z.array(z.string().url()).max(12),
  semValor: z.boolean().optional(),
});

function hostSeguro(u: URL): boolean {
  if (u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".")) return false;
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(h) || h.includes(":")) return false;
  return true;
}

async function baixa(url: string): Promise<{ dados: Buffer; tipo: string }> {
  const u = new URL(url);
  if (!hostSeguro(u)) throw new Error("Endereço de foto não permitido.");
  const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 Catalogol" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`Foto indisponível (${r.status}).`);
  const tipo = (r.headers.get("content-type") || "").split(";")[0];
  if (!/^image\/(jpeg|png|webp|gif)$/.test(tipo)) throw new Error("A foto não é uma imagem válida.");
  const dados = Buffer.from(await r.arrayBuffer());
  if (dados.length > 15_000_000) throw new Error("Foto grande demais.");
  return { dados, tipo };
}

export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const p = corpo.safeParse(await request.json().catch(() => null));
  if (!p.success) return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  const o = p.data;

  const { data: loja } = await db.from("lojas").select("id").eq("id", o.lojaId).maybeSingle();
  if (!loja) return Response.json({ erro: "Loja não encontrada." }, { status: 404 });

  try {
    const { data: existente } = await db.from("produtos").select("id").eq("loja_id", o.lojaId).eq("csv_id", o.idExterno).maybeSingle();
    if (existente) return Response.json({ produtoId: existente.id, fotos: 0, jaExistia: true });

    const versao = Date.now().toString(36);
    const urls: string[] = [];
    let falhaFoto: string | null = null;
    for (let i = 0; i < o.fotos.length; i++) {
      try {
        const { dados, tipo } = await baixa(o.fotos[i]);
        if (!(await ehFotoDeProduto(dados))) continue;
        urls.push(await sobeFoto(`${o.lojaId}/csv-${i + 1}-${versao}-${Math.random().toString(36).slice(2, 6)}`, dados, tipo));
      } catch (e) {
        falhaFoto = e instanceof Error ? e.message : "Erro na foto.";
      }
    }
    if (o.fotos.length > 0 && urls.length === 0) throw new Error(falhaFoto ?? "Nenhuma foto utilizável.");

    const { data: produto, error } = await db
      .from("produtos")
      .insert({
        loja_id: o.lojaId,
        csv_id: o.idExterno,
        titulo_original: o.nome,
        nome: o.nome,
        time_nome: o.time ?? null,
        temporada: o.temporada ?? null,
        modelo: o.modelo ?? null,
        categoria: o.categoria,
        tamanhos: o.tamanhos ?? null,
        preco: o.semValor ? null : (o.preco ?? null),
        preco_antigo: o.semValor ? null : (o.precoAntigo ?? null),
      })
      .select("id")
      .single();
    if (error || !produto) throw new Error(error?.message ?? "Não foi possível criar o produto.");

    if (urls.length) {
      const { error: ef } = await db.from("produto_fotos").insert(urls.map((url, ordem) => ({ produto_id: produto.id, loja_id: o.lojaId, url, ordem })));
      if (ef) {
        await db.from("produtos").delete().eq("id", produto.id);
        throw new Error(ef.message);
      }
    }
    return Response.json({ produtoId: produto.id, fotos: urls.length, jaExistia: false, aviso: falhaFoto && urls.length < o.fotos.length ? "Algumas fotos não foram baixadas." : undefined });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Erro ao importar." }, { status: 500 });
  }
}
