"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { useState } from "react";
import Selo from "./Selo";

export type GrupoTimes = { liga: string; times: { nome: string; img: string | null; href: string }[] };

/** "Compre por Time": abas de liga e uma fileira de selos padronizados. */
export default function CompreTime({ grupos, cor }: { grupos: GrupoTimes[]; cor: string }) {
  const [aba, setAba] = useState(0);
  if (grupos.length === 0) return null;
  const g = grupos[Math.min(aba, grupos.length - 1)];
  return (
    <section className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Compre por Time</h2>
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <p className="mt-1 text-sm text-zinc-500">Escolha o time e veja todas as camisas.</p>
      <div className="sem-barra mt-4 flex gap-5 overflow-x-auto border-b border-zinc-200">
        {grupos.map((x, k) => (
          <button
            key={x.liga}
            onClick={() => setAba(k)}
            className={`-mb-px whitespace-nowrap border-b-2 pb-2 text-xs font-extrabold uppercase tracking-wide ${k === aba ? "" : "border-transparent text-zinc-500"}`}
            style={k === aba ? { borderColor: cor, color: cor } : undefined}
          >
            {x.liga}
          </button>
        ))}
      </div>
      <div className="sem-barra mt-4 flex gap-5 overflow-x-auto rounded-3xl bg-zinc-100 px-5 py-5">
        {g.times.map((t) => (
          <Link key={t.nome} href={t.href} className="flex w-[84px] shrink-0 flex-col items-center gap-2 text-center">
            <Selo nome={t.nome} img={t.img} cor={cor} />
            <span className="line-clamp-2 text-xs font-medium leading-tight">{t.nome}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
