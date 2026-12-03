"use client";
import { useEffect, useRef } from "react";

const ITENS = [
  ["flamengo", "left-[4%] top-[28%]", 0.12, 64],
  ["palmeiras", "right-[5%] top-[22%]", -0.1, 72],
  ["corinthians", "left-[12%] top-[62%]", -0.18, 52],
  ["sao-paulo", "right-[11%] top-[58%]", 0.16, 58],
] as const;

export function Flutuantes() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const on = () => refs.current.forEach((el, k) => { if (el) el.style.transform = `translateY(${scrollY * ITENS[k][2] * -1}px) rotate(${scrollY * 0.03 * (k % 2 ? -1 : 1)}deg)`; });
    on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on);
  }, []);
  return (
    <div className="pointer-events-none absolute inset-0 hidden md:block">
      {ITENS.map(([e, pos, , s], k) => (
        <div key={e} ref={(el) => { refs.current[k] = el; }} className={`absolute ${pos}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/escudos/${e}.webp`} alt="" width={s} height={s} style={{ animation: `flut ${5 + k}s ease-in-out infinite` }} className="opacity-70 drop-shadow-[0_0_30px_rgba(10,92,255,.5)]" />
        </div>
      ))}
    </div>
  );
}
