"use client";
import { useEffect, useRef, useState } from "react";

const DE: Record<string, string> = {
  up: "translate-y-10",
  left: "-translate-x-12",
  right: "translate-x-12",
  zoom: "scale-90",
};

export function Reveal({ children, delay = 0, className = "", from = "up" }: { children: React.ReactNode; delay?: number; className?: string; from?: "up" | "left" | "right" | "zoom" }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-[900ms] ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none ${on ? "translate-x-0 translate-y-0 scale-100 opacity-100 blur-0" : `${DE[from]} opacity-0 blur-[6px]`} ${className}`}>
      {children}
    </div>
  );
}

// Título que aparece palavra por palavra.
export function Palavras({ texto, destaque, className = "" }: { texto: string; destaque?: string; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const ws: [string, boolean][] = [...texto.split(" ").filter(Boolean).map((w): [string, boolean] => [w, false]), ...(destaque ?? "").split(" ").filter(Boolean).map((w): [string, boolean] => [w, true])];
  return (
    <h2 ref={ref} className={className}>
      {ws.map(([w, d], k) => (
        <span key={k} className="inline-block overflow-hidden pb-1 align-bottom">
          <span style={{ transitionDelay: `${k * 70}ms` }}
            className={`inline-block transition-all duration-700 ease-[cubic-bezier(.2,.7,.2,1)] ${on ? "translate-y-0 opacity-100" : "translate-y-full opacity-0"} ${d ? "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-transparent" : ""}`}>{w}&nbsp;</span>
        </span>
      ))}
    </h2>
  );
}
