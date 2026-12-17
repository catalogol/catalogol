"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { useEffect, useRef, useState } from "react";
import { useRolagemAuto } from "./useRolagemAuto";

/**
 * Seção com título e uma fileira em carrossel automático: os produtos passam sozinhos, em loop.
 * Pausa com o mouse em cima ou ao tocar/arrastar, e continua sozinho depois. Setas no computador.
 */
export default function Vitrine({
  titulo,
  subtitulo,
  id,
  verTodos,
  auto = true,
  grade = false,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  id?: string;
  verTodos?: string;
  auto?: boolean;
  /** true = produtos em grade (linhas, um embaixo do outro) em vez de carrossel. */
  grade?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rola = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });

  // A cópia só existe para o loop. Se os produtos cabem na tela, não repete (senão 1 produto aparecia 2 vezes).
  const [cabe, setCabe] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const mede = () => {
      const originais = Array.from(el.children).filter((c) => !c.hasAttribute("data-copia")) as HTMLElement[];
      if (originais.length === 0) return;
      const ultimo = originais[originais.length - 1];
      setCabe(ultimo.offsetLeft + ultimo.offsetWidth - originais[0].offsetLeft <= el.clientWidth);
    };
    mede();
    const ro = new ResizeObserver(mede);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useRolagemAuto(ref, auto && !cabe && !grade);

  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titulo}</h2>
        <span className="h-px flex-1 bg-zinc-200" />
        {verTodos && <Link href={verTodos} className="text-sm font-semibold underline">Ver todas</Link>}
        <div className={`${grade ? "hidden" : "hidden sm:flex"} gap-2`}>
          <button aria-label="Anterior" onClick={() => rola(-1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">‹</button>
          <button aria-label="Próximo" onClick={() => rola(1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">›</button>
        </div>
      </div>
      {subtitulo && <p className="mt-1 text-sm text-zinc-500">{subtitulo}</p>}
      {grade ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4 [&>*]:!w-auto">{children}</div>
      ) : (
      <div ref={ref} className="sem-barra -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:gap-4">
        {children}
        {auto && !cabe && (
          <div data-copia aria-hidden="true" className="contents">
            {children}
          </div>
        )}
      </div>
      )}
    </section>
  );
}
