"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ASSINAR_HREF } from "./config";

export function Nav() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const on = () => { const h = document.documentElement.scrollHeight - innerHeight; if (bar.current) bar.current.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`; };
    on(); addEventListener("scroll", on, { passive: true }); return () => removeEventListener("scroll", on);
  }, []);
  return (
    <>
      <div ref={bar} className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left scale-x-0 bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]" />
      <header className="fixed inset-x-0 top-3 z-50 px-3">
        <div className="mx-auto flex max-w-5xl items-center justify-between rounded-full border border-white/10 bg-[#070B16]/75 py-2 pl-4 pr-2 text-white backdrop-blur-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-escuro.png" alt="Catalogol" className="h-6 w-auto sm:h-7" />
          <nav className="flex items-center gap-1 text-sm">
            <a href="#planos" className="hidden px-3 py-2 text-white/70 hover:text-white sm:block">Planos</a>
            <a href="#duvidas" className="hidden px-3 py-2 text-white/70 hover:text-white sm:block">Dúvidas</a>
            <Link href="/entrar" className="px-2 py-2 text-[13px] text-white/80 hover:text-white sm:px-3 sm:text-sm">Entrar</Link>
            <Link href={ASSINAR_HREF} className="whitespace-nowrap rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] px-3 py-2 text-[11px] sm:px-4 sm:text-[13px] font-semibold uppercase tracking-wide text-white shadow-[0_0_24px_-4px_#0A5CFF]">Quero minha loja</Link>
          </nav>
        </div>
      </header>
    </>
  );
}
