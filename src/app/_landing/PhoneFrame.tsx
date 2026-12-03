"use client";
import { useEffect, useRef, useState } from "react";

// iPhone moderno: titânio, bordas finas, Dynamic Island e barra home.
// O conteúdo é desenhado numa tela de tamanho fixo (DW x DH) e escalado para caber, então nada fica espremido.
const DW = 250;
const DH = Math.round((DW * 19.5) / 9);

export function PhoneFrame({ children, className = "", style, escalar = true }: { children: React.ReactNode; className?: string; style?: React.CSSProperties; escalar?: boolean }) {
  const tela = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(1);
  useEffect(() => {
    const el = tela.current; if (!el || !escalar) return;
    const ro = new ResizeObserver(() => setS(el.clientWidth / DW));
    ro.observe(el); return () => ro.disconnect();
  }, [escalar]);
  const btn = "absolute w-[3px] rounded-sm bg-gradient-to-b from-[#5b5f68] to-[#2a2d33]";
  return (
    <div className={`relative ${className}`} style={style}>
      <span className={`${btn} -left-[2px] top-[16%] h-[3.5%]`} />
      <span className={`${btn} -left-[2px] top-[22%] h-[7%]`} />
      <span className={`${btn} -left-[2px] top-[31%] h-[7%]`} />
      <span className={`${btn} -right-[2px] top-[26%] h-[11%]`} />
      <div className="rounded-[2.9rem] bg-gradient-to-br from-[#6b7079] via-[#2b2e35] to-[#4a4e57] p-[2px] shadow-[0_0_90px_-10px_#0A5CFF,0_30px_60px_-20px_rgba(0,0,0,.6)]">
        <div className="rounded-[2.85rem] bg-black p-[6px]">
          <div ref={tela} className="relative aspect-[9/19.5] overflow-hidden rounded-[2.4rem] bg-black">
            {escalar ? (
              <div style={{ width: DW, height: DH, transform: `scale(${s})`, transformOrigin: "top left" }}>{children}</div>
            ) : children}
            <span className="pointer-events-none absolute left-1/2 top-[1.6%] z-30 h-[3.2%] w-[29%] -translate-x-1/2 rounded-full bg-black" />
            <span className="pointer-events-none absolute bottom-[1.2%] left-1/2 z-30 h-[0.55%] min-h-[3px] w-[34%] -translate-x-1/2 rounded-full bg-white/80 mix-blend-difference" />
          </div>
        </div>
      </div>
    </div>
  );
}
