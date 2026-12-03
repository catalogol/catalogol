"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Fileira única com rolagem lateral (snap), barra de progresso na cor da loja e setas nas pontas. */
export function Trilho({ children, cor }: { children: React.ReactNode; cor: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ largura: 100, esq: 0, rola: false });

  const mede = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const rola = el.scrollWidth > el.clientWidth + 2;
    setM({ rola, largura: rola ? (el.clientWidth / el.scrollWidth) * 100 : 100, esq: rola ? (el.scrollLeft / el.scrollWidth) * 100 : 0 });
  }, []);

  useEffect(() => {
    mede();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(mede);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mede]);

  const vai = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div>
      <div ref={ref} onScroll={mede} className="flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {children}
      </div>
      {m.rola && (
        <div className="mt-3 flex items-center gap-2">
          <button type="button" aria-label="Anterior" onClick={() => vai(-1)} className="flex h-5 w-5 shrink-0 items-center justify-center text-[10px] opacity-60 hover:opacity-100" style={{ color: cor }}>◀</button>
          <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-zinc-200/80">
            <span className="absolute inset-y-0 rounded-full transition-[left] duration-100" style={{ width: `${m.largura}%`, left: `${m.esq}%`, background: cor }} />
          </div>
          <button type="button" aria-label="Próximo" onClick={() => vai(1)} className="flex h-5 w-5 shrink-0 items-center justify-center text-[10px] opacity-60 hover:opacity-100" style={{ color: cor }}>▶</button>
        </div>
      )}
    </div>
  );
}
