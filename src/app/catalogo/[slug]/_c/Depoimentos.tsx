"use client";
import { useRef } from "react";
import type { Depoimento } from "@/lib/padroes";
import { Estrelas } from "./CartaoProduto";
import { useRolagemAuto } from "./useRolagemAuto";

function Cartoes({ itens }: { itens: Depoimento[] }) {
  return (
    <>
      {itens.map((d, i) => (
        <figure key={d.nome + i} className="w-[72%] shrink-0 overflow-hidden rounded-2xl border border-zinc-200 bg-white sm:w-[260px]">
          {d.foto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.foto} alt={`Cliente ${d.nome}`} loading="lazy" className="aspect-square w-full object-cover" />
          )}
          <figcaption className="space-y-1 p-3">
            <Estrelas />
            <p className="text-sm leading-snug text-zinc-700">{d.texto}</p>
            <p className="pt-1 text-sm font-bold">{d.nome}</p>
            {d.cidade && <p className="text-xs text-zinc-500">{d.cidade}</p>}
          </figcaption>
        </figure>
      ))}
    </>
  );
}

/** Feedbacks de clientes em fileira que rola sozinha, em loop (pausa ao encostar/arrastar). */
export default function Depoimentos({ itens }: { itens: Depoimento[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useRolagemAuto(ref, itens.length > 0);
  if (itens.length === 0) return null;
  return (
    <section className="py-2">
      <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Quem já comprou e recebeu</h2>
      <p className="mt-1 text-center text-sm text-zinc-500">Fotos reais dos nossos clientes.</p>
      <div ref={ref} className="sem-barra -mx-4 mt-6 flex gap-3 overflow-x-auto px-4 pb-2">
        <Cartoes itens={itens} />
        <div data-copia aria-hidden="true" className="contents">
          <Cartoes itens={itens} />
        </div>
      </div>
    </section>
  );
}
