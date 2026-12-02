"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";

const VELOCIDADE = 36; // pixels por segundo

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
  children,
}: {
  titulo: string;
  subtitulo?: string;
  id?: string;
  verTodos?: string;
  auto?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const rola = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });

  useEffect(() => {
    const el = ref.current;
    if (!el || !auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pos = el.scrollLeft;
    let ultimo = 0;
    let pausadoAte = 0;
    let visivel = true;
    let raf = 0;
    const pausa = (ms: number) => (pausadoAte = performance.now() + ms);

    const obs = new IntersectionObserver(([e]) => (visivel = e.isIntersecting));
    obs.observe(el);

    const passo = (t: number) => {
      raf = requestAnimationFrame(passo);
      const dt = Math.min(0.1, (t - ultimo) / 1000);
      ultimo = t;
      if (!visivel || t < pausadoAte) {
        pos = el.scrollLeft;
        return;
      }
      const copia = el.querySelector<HTMLElement>("[data-copia]")?.firstElementChild as HTMLElement | null;
      const primeiro = el.firstElementChild as HTMLElement | null;
      if (!copia || !primeiro) return;
      const periodo = copia.offsetLeft - primeiro.offsetLeft; // largura de uma volta completa
      if (periodo <= el.clientWidth) return; // cabe tudo na tela: não precisa rodar
      if (Math.abs(el.scrollLeft - pos) > 2) pos = el.scrollLeft; // alguém mexeu (seta/arrasto)
      pos += VELOCIDADE * dt;
      if (pos >= periodo) pos -= periodo;
      el.scrollLeft = pos;
    };
    raf = requestAnimationFrame(passo);

    const entra = () => pausa(1e9);
    const sai = () => pausa(1500);
    const toca = () => pausa(4000);
    el.addEventListener("mouseenter", entra);
    el.addEventListener("mouseleave", sai);
    el.addEventListener("touchstart", toca, { passive: true });
    el.addEventListener("touchend", toca, { passive: true });
    el.addEventListener("wheel", toca, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      el.removeEventListener("mouseenter", entra);
      el.removeEventListener("mouseleave", sai);
      el.removeEventListener("touchstart", toca);
      el.removeEventListener("touchend", toca);
      el.removeEventListener("wheel", toca);
    };
  }, [auto]);

  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{titulo}</h2>
        <span className="h-px flex-1 bg-zinc-200" />
        {verTodos && <Link href={verTodos} className="text-sm font-semibold underline">Ver todas</Link>}
        <div className="hidden gap-2 sm:flex">
          <button aria-label="Anterior" onClick={() => rola(-1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">‹</button>
          <button aria-label="Próximo" onClick={() => rola(1)} className="h-9 w-9 rounded-full border border-zinc-300 text-lg hover:bg-zinc-100">›</button>
        </div>
      </div>
      {subtitulo && <p className="mt-1 text-sm text-zinc-500">{subtitulo}</p>}
      <div ref={ref} className="sem-barra -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:gap-4">
        {children}
        {auto && (
          <div data-copia aria-hidden="true" className="contents">
            {children}
          </div>
        )}
      </div>
    </section>
  );
}
