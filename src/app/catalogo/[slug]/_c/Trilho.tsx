"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Fileira única com rolagem lateral (snap), barra de progresso na cor da loja e setas nas pontas. */
export function Trilho({ children, cor }: { children: React.ReactNode; cor: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [m, setM] = useState({ largura: 100, esq: 0, rola: false, arrasta: false });

  const mede = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const rola = el.scrollWidth > el.clientWidth + 2;
    setM((a) => ({ ...a, rola, largura: rola ? (el.clientWidth / el.scrollWidth) * 100 : 100, esq: rola ? (el.scrollLeft / el.scrollWidth) * 100 : 0 }));
  }, []);

  useEffect(() => {
    mede();
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(mede);
    ro.observe(el);
    return () => ro.disconnect();
  }, [mede]);

  const arrasta = useRef(false);
  const leva = (clientX: number, barra: HTMLElement) => {
    const el = ref.current; if (!el) return;
    const r = barra.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    el.scrollTo({ left: p * el.scrollWidth - el.clientWidth / 2, behavior: "instant" });
  };

  const vai = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: "smooth" });

  return (
    <div>
      <div ref={ref} onScroll={mede} className={`flex gap-3 ${m.arrasta ? "" : "snap-x snap-mandatory"} overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden`}>
        {children}
      </div>
      {m.rola && (
        <div className="mt-3 flex items-center gap-2">
          <button type="button" aria-label="Anterior" onClick={() => vai(-1)} className="flex h-5 w-5 shrink-0 items-center justify-center text-[10px] opacity-60 hover:opacity-100" style={{ color: cor }}>◀</button>
          <div
            role="scrollbar" aria-label="Rolar lista" aria-valuenow={Math.round(m.esq)}
            className="flex h-5 flex-1 cursor-pointer touch-none items-center"
            onPointerDown={(e) => { arrasta.current = true; e.currentTarget.setPointerCapture(e.pointerId); setM((a) => ({ ...a, arrasta: true })); leva(e.clientX, e.currentTarget); }}
            onPointerMove={(e) => { if (arrasta.current) leva(e.clientX, e.currentTarget); }}
            onPointerUp={() => { arrasta.current = false; setM((a) => ({ ...a, arrasta: false })); }}
            onPointerCancel={() => { arrasta.current = false; setM((a) => ({ ...a, arrasta: false })); }}
          >
            <div className="relative h-2 w-full overflow-hidden rounded-full bg-zinc-200/80">
              <span className="absolute inset-y-0 rounded-full" style={{ width: `${m.largura}%`, left: `${m.esq}%`, background: cor }} />
            </div>
          </div>
          <button type="button" aria-label="Próximo" onClick={() => vai(1)} className="flex h-5 w-5 shrink-0 items-center justify-center text-[10px] opacity-60 hover:opacity-100" style={{ color: cor }}>▶</button>
        </div>
      )}
    </div>
  );
}
