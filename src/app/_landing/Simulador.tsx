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
      ref.current += (alvo - ref.current) * 0.15;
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
  const box = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState(3);
  useEffect(() => {
    const on = () => {
      const el = box.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      setQ(Math.round(3 + p * 27));
    };
    on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on);
  }, []);
  const mes = Math.round(q * LUCRO * SEMANAS);
  const anim = useAnim(mes);
  const max = 30 * LUCRO * SEMANAS * 12;
  return (
    <section ref={box} className="sec-dark sec-round relative h-[300vh]">
      <div className="sticky top-0 flex h-[100svh] items-center px-5">
        <div className="mx-auto w-full max-w-3xl">
          <div className="mb-6 text-center">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00D4FF]">Simulador</p>
            <h2 className="text-3xl font-bold md:text-5xl">Quanto a sua loja pode <span className="bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-transparent">render?</span></h2>
            <p className="mt-2 text-sm text-white/50">Role a página e veja o valor subir sozinho.</p>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur md:p-9">
            <div className="flex items-center justify-between text-sm text-white/60"><span>Camisas vendidas por semana</span><span className="text-3xl font-extrabold text-white">{q}</span></div>
            <input type="range" min={1} max={30} value={q} onChange={(e) => setQ(+e.target.value)} className="mt-2 h-2 w-full cursor-pointer accent-[#00D4FF]" aria-label="Camisas por semana" />
            <p className="mt-6 text-sm text-white/60">Lucro estimado por mês</p>
            <p className="bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-5xl font-extrabold text-transparent md:text-7xl">{brl(anim)}</p>
            <div className="mt-5 flex h-28 items-end gap-1.5 md:h-36">
              {Array.from({ length: 12 }, (_, k) => (
                <div key={k} className="flex-1 rounded-t-md bg-gradient-to-t from-[#0A5CFF] to-[#00D4FF] transition-[height] duration-500 ease-out" style={{ height: `${Math.max(4, ((mes * (k + 1)) / max) * 100)}%`, opacity: 0.45 + k * 0.05 }} />
              ))}
            </div>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-white/35"><span>mês 1</span><span>mês 12</span></div>
            <p className="mt-3 text-[11px] text-white/40">Acumulado ao longo de 12 meses, com lucro médio de {brl(LUCRO)} por camisa. Simulação, não é promessa de resultado.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
