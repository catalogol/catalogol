"use client";
import { useEffect, useState } from "react";

/** Barra superior com frases que se revezam, uma de cada vez, com setas. */
export default function AvisoRotativo({ frases, fundo, texto }: { frases: string[]; fundo: string; texto: string }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const n = frases.length;

  useEffect(() => {
    if (n < 2 || pausa) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), 4000);
    return () => clearInterval(t);
  }, [n, pausa]);

  if (n === 0) return null;
  const vai = (d: number) => setI((v) => (v + d + n) % n);
  const seta = "flex h-8 w-8 items-center justify-center rounded-full text-lg opacity-80 hover:opacity-100";

  return (
    <div
      className="relative flex items-center justify-between px-2 text-xs font-bold sm:px-6 sm:text-sm"
      style={{ background: fundo, color: texto }}
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
    >
      {n > 1 ? <button aria-label="Aviso anterior" onClick={() => vai(-1)} className={seta}>‹</button> : <span className="w-8" />}
      <div className="relative h-9 flex-1 overflow-hidden" aria-live="polite">
        {frases.map((f, k) => (
          <p
            key={k}
            aria-hidden={k !== i}
            className="absolute inset-0 flex items-center justify-center px-2 text-center transition-all duration-500"
            style={{ opacity: k === i ? 1 : 0, transform: `translateY(${k === i ? 0 : k < i ? -100 : 100}%)` }}
          >
            {f}
          </p>
        ))}
      </div>
      {n > 1 ? <button aria-label="Próximo aviso" onClick={() => vai(1)} className={seta}>›</button> : <span className="w-8" />}
    </div>
  );
}
