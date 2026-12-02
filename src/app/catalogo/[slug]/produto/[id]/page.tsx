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
    <div style={{ ["--cor" as string]: loja.cor_principal }}>
      <header className="flex items-center justify-between px-4 py-3 text-white" style={{ background: "var(--cor)" }}>
        <Link href={`/catalogo/${slug}`} className="font-bold">← {loja.nome}</Link>
        <Link href={`/catalogo/${slug}/carrinho`} className="rounded bg-white/20 px-3 py-1 text-sm font-semibold">Meu pedido</Link>
      </header>
      <main className="mx-auto grid max-w-5xl gap-6 p-4 md:grid-cols-2">
        <div className="space-y-2">
          {fotos.map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={f} alt={p.nome} className="w-full rounded-lg border" />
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
