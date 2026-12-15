import { notFound } from "next/navigation";
import { getLoja } from "@/lib/loja";
import { POLITICAS_IDS, politicaPadrao } from "@/lib/padroes";

export const revalidate = 60;

export default async function Informacoes({ params }: { params: Promise<{ slug: string }> }) {
  const loja = await getLoja((await params).slug);
  if (!loja) notFound();
  const blocos = POLITICAS_IDS.map((b) => ({ id: b.id, t: b.t, x: loja.vitrine.politicas[b.id] ?? politicaPadrao(b.id, loja.nome, !loja.vitrine.mostrarWhats, loja.vitrine.nicho) })).concat(loja.vitrine.politicasExtras.map((b) => ({ id: b.id, t: b.t, x: b.x })));
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Informações</h1>
      {blocos.map((b) => (
        <section key={b.id} id={b.id} className="scroll-mt-24">
          <h2 className="text-xl font-extrabold">{b.t}</h2>
          <p className="mt-2 whitespace-pre-line leading-relaxed text-zinc-600">{b.x}</p>
        </section>
      ))}
    </main>
  );
}
