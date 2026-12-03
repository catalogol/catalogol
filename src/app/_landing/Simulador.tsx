"use client";
import { useEffect, useRef, useState } from "react";

const LUCRO = 100; // lucro médio por camisa (simulação)
const SEMANAS = 4.33;

function useAnim(alvo: number) {
  const [v, setV] = useState(alvo);
  const ref = useRef(alvo);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      ref.current += (alvo - ref.current) * 0.18;
      if (Math.abs(alvo - ref.current) < 0.5) ref.current = alvo;
      setV(ref.current);
      if (ref.current !== alvo) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [alvo]);
  return v;
}

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

export function Simulador() {
  const [q, setQ] = useState(10);
  const mes = Math.round(q * LUCRO * SEMANAS);
  const anim = useAnim(mes);
  const pts = Array.from({ length: 12 }, (_, k) => [k, mes * (k + 1)] as const);
  const max = 30 * LUCRO * SEMANAS * 12;
  const path = pts.map(([k, y]) => `${k === 0 ? "M" : "L"}${(k / 11) * 300},${110 - (y / max) * 100}`).join(" ");
  return (
    <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-white/[0.03] p-6 md:p-10">
      <p className="text-sm text-white/60">Quantas camisas você vende por semana?</p>
      <div className="mt-3 flex items-center gap-4">
        <input type="range" min={1} max={30} value={q} onChange={(e) => setQ(+e.target.value)} className="h-2 w-full cursor-pointer accent-[#00D4FF]" aria-label="Camisas por semana" />
        <span className="w-12 text-right text-2xl font-bold">{q}</span>
      </div>
      <p className="mt-8 text-sm text-white/60">Lucro estimado por mês</p>
      <p className="bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-5xl font-extrabold text-transparent md:text-6xl">{brl(anim)}</p>
      <svg viewBox="0 0 300 115" className="mt-4 w-full" aria-hidden>
        <defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stopColor="#0A5CFF" /><stop offset="1" stopColor="#00D4FF" /></linearGradient></defs>
        <path d={path} fill="none" stroke="url(#g)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ transition: "d .5s" }} />
      </svg>
      <p className="mt-2 text-[11px] text-white/40">Simulação com lucro médio de {brl(LUCRO)} por camisa, ao longo de 12 meses. Não é promessa de resultado.</p>
    </div>
  );
}
