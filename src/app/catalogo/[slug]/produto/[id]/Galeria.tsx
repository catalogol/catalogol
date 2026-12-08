"use client";
import { useRef, useState } from "react";

/** Foto grande com miniaturas embaixo; no celular dá para deslizar. */
export default function Galeria({ fotos, alt, cor }: { fotos: string[]; alt: string; cor: string }) {
  const [i, setI] = useState(0);
  const x0 = useRef<number | null>(null);
  if (fotos.length === 0) return <div className="aspect-square rounded-2xl bg-zinc-100" />;
  const vai = (n: number) => setI((n + fotos.length) % fotos.length);
  return (
    <div className="min-w-0 space-y-3">
      <div
        className="relative overflow-hidden rounded-2xl bg-zinc-100"
        onTouchStart={(e) => (x0.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (x0.current == null) return;
          const d = e.changedTouches[0].clientX - x0.current;
          if (Math.abs(d) > 40) vai(i + (d < 0 ? 1 : -1));
          x0.current = null;
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotos[i]} alt={alt} className="aspect-[4/5] w-full object-cover" />
        {fotos.length > 1 && (
          <>
            <button style={{ background: "rgba(255,255,255,.9)" }} aria-label="Foto anterior" onClick={() => vai(i - 1)} className="absolute left-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 rounded-full text-lg text-zinc-900 shadow sm:block">‹</button>
            <button style={{ background: "rgba(255,255,255,.9)" }} aria-label="Próxima foto" onClick={() => vai(i + 1)} className="absolute right-2 top-1/2 hidden h-9 w-9 -translate-y-1/2 rounded-full text-lg text-zinc-900 shadow sm:block">›</button>
          </>
        )}
      </div>
      {fotos.length > 1 && (
        <div className="sem-barra flex gap-2 overflow-x-auto">
          {fotos.map((f, k) => (
            <button key={f} onClick={() => setI(k)} aria-label={`Foto ${k + 1}`} className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-zinc-100" style={{ borderColor: k === i ? cor : "#e4e4e7" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
