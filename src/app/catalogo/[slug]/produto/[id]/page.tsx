import Link from "next/link";
import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import { brl } from "@/lib/format";
import { expandeTamanhos } from "@/lib/tamanhos";
import AdicionaAoPedido from "./AdicionaAoPedido";

export const revalidate = 60;

export default async function Produto({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const db = supabasePublico();
  const { data: loja } = await db.from("lojas").select("id,nome,cor_principal").eq("slug", slug).maybeSingle();
  if (!loja) notFound();
  const { data: p } = await db
    .from("produtos")
    .select("id,nome,preco,tamanhos,temporada,categoria,produto_fotos(url,ordem)")
    .eq("id", id)
    .eq("loja_id", loja.id)
    .eq("ativo", true)
    .maybeSingle();
  if (!p) notFound();
  const fotos = [...(p.produto_fotos ?? [])].sort((a, b) => a.ordem - b.ordem).map((f) => f.url);

  return (
    <div>
      <main className="mx-auto grid max-w-5xl gap-6 px-4 py-6 md:grid-cols-2">
        <div className="space-y-2">
          {fotos.map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={f} alt={p.nome} className="w-full rounded-2xl border border-zinc-200" />
          ))}
        </div>
        <div className="space-y-4 md:sticky md:top-4 md:self-start">
          <h1 className="text-xl font-bold">{p.nome}</h1>
          <p className="text-2xl font-bold" style={{ color: "var(--cor)" }}>{brl(p.preco)}</p>
          <AdicionaAoPedido slug={slug} produto={{ id: p.id, nome: p.nome, preco: p.preco, foto: fotos[0] }} tamanhos={expandeTamanhos(p.tamanhos)} />
        </div>
      </main>
    </div>
  );
}
