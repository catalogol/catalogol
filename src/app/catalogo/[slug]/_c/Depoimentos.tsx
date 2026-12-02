import type { Depoimento } from "@/lib/padroes";
import { Estrelas } from "./CartaoProduto";

export default function Depoimentos({ itens }: { itens: Depoimento[] }) {
  if (itens.length === 0) return null;
  return (
    <section className="py-2">
      <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Quem já comprou e recebeu</h2>
      <p className="mt-1 text-center text-sm text-zinc-500">Fotos reais dos nossos clientes.</p>
      <div className="sem-barra mt-6 flex snap-x gap-3 overflow-x-auto pb-2">
        {itens.map((d) => (
          <figure key={d.nome} className="w-[72%] shrink-0 snap-start overflow-hidden rounded-2xl border border-zinc-200 bg-white sm:w-[260px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={d.foto} alt={`Cliente ${d.nome}`} loading="lazy" className="aspect-square w-full object-cover" />
            <figcaption className="space-y-1 p-3">
              <Estrelas />
              <p className="text-sm leading-snug text-zinc-700">{d.texto}</p>
              <p className="pt-1 text-sm font-bold">{d.nome}</p>
              <p className="text-xs text-zinc-500">{d.cidade}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
