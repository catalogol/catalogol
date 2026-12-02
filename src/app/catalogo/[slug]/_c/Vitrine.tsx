"use client";
import { useRef } from "react";

/** Seção com título e uma fileira que rola para o lado (setas no computador, deslizar no celular). */
export default function Vitrine({ titulo, subtitulo, id, children }: { titulo: string; subtitulo?: string; id?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const rola = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titulo}</h2>
        <span className="h-px flex-1 bg-zinc-200" />
        <div className="hidden gap-2 sm:flex">
          <button aria-label="Anterior" onClick={() => rola(-1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">‹</button>
          <button aria-label="Próximo" onClick={() => rola(1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">›</button>
        </div>
      </div>
      {subtitulo && <p className="mt-1 text-sm text-zinc-500">{subtitulo}</p>}
      <div ref={ref} className="sem-barra -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:gap-4">{children}</div>
    </section>
  );
}
