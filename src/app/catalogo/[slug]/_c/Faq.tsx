"use client";
import { useState } from "react";
import type { PerguntaFaq } from "@/lib/padroes";

/** Perguntas frequentes em sanfona: uma aberta por vez. */
export default function Faq({ itens, cor }: { itens: PerguntaFaq[]; cor: string }) {
  const [aberta, setAberta] = useState<number | null>(null);
  if (itens.length === 0) return null;
  return (
    <section className="py-2">
      <h2 className="text-center text-2xl font-extrabold tracking-tight sm:text-3xl">Perguntas frequentes</h2>
      <div className="mx-auto mt-6 max-w-3xl space-y-3">
        {itens.map((q, i) => {
          const on = aberta === i;
          return (
            <div key={i} className="rounded-2xl border border-zinc-200 bg-white">
              <button type="button" aria-expanded={on} onClick={() => setAberta(on ? null : i)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left">
                <span className="font-bold">{q.p}</span>
                <span aria-hidden className="text-2xl font-bold leading-none" style={{ color: cor }}>{on ? "−" : "+"}</span>
              </button>
              {on && <p className="px-5 pb-5 text-sm leading-relaxed text-zinc-600">{q.r}</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}
