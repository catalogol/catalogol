import { randomUUID } from "crypto";
import { clienteDoLojista } from "@/lib/supabase-token";
import { sobeFoto } from "@/lib/r2";

export const maxDuration = 30;

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const LIMITE = 4 * 1024 * 1024; // a Vercel aceita ~4,5 MB por requisição

/** Sobe logo, banner, foto de produto (lojista) ou escudo de time (admin) para o R2 e devolve o endereço público. */
export async function POST(request: Request) {
  const db = clienteDoLojista(request);
  if (!db) return Response.json({ erro: "Faça login." }, { status: 401 });
  const { data: sessao } = await db.auth.getUser();
  if (!sessao.user) return Response.json({ erro: "Sessão inválida." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const arquivo = form?.get("arquivo");
  const tipo = String(form?.get("tipo") ?? "");
  if (!(arquivo instanceof File) || !["logo", "banner", "escudo", "produto", "suporte"].includes(tipo)) {
    return Response.json({ erro: "Dados inválidos." }, { status: 400 });
  }
  if (!TIPOS.includes(arquivo.type)) return Response.json({ erro: "Use uma imagem JPG, PNG ou WebP." }, { status: 400 });
  if (arquivo.size > LIMITE) return Response.json({ erro: "Imagem grande demais (máximo 4 MB)." }, { status: 400 });

  let pasta: string;
  if (tipo === "escudo") {
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return Response.json({ erro: "Só o administrador sobe escudos." }, { status: 403 });
    pasta = "escudos";
  } else if (tipo === "suporte" && (await db.rpc("eh_equipe")).data) {
    pasta = "suporte";
  } else {
    const { data: loja } = await db.from("lojas").select("id").eq("dono_id", sessao.user.id).maybeSingle();
    if (!loja) return Response.json({ erro: "Crie sua loja primeiro." }, { status: 403 });
    pasta = `lojas/${loja.id}`;
  }

  try {
    const url = await sobeFoto(`${pasta}/${tipo}-${randomUUID().slice(0, 8)}`, Buffer.from(await arquivo.arrayBuffer()), arquivo.type);
    return Response.json({ url });
  } catch (e) {
    return Response.json({ erro: e instanceof Error ? e.message : "Falha ao enviar a imagem." }, { status: 500 });
  }
}
