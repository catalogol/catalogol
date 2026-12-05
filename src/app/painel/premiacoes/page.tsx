"use client";
import { useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { PLACAS } from "@/lib/placas";
import { faturamentoPago } from "@/lib/faturamento";
import { card, Titulo } from "../ui";

export default function Premiacoes() {
  const { loja, db } = useLoja();
  const [total, setTotal] = useState<number | null>(null);
  const [semImg, setSemImg] = useState<Record<string, boolean>>({});

  useEffect(() => {
    faturamentoPago(db, loja.id).then(setTotal, () => setTotal(0));
  }, [db, loja.id]);

  const t = total ?? 0;
  const proxima = PLACAS.find((p) => t < p.meta);

  return (
    <div className="max-w-6xl space-y-5">
      <Titulo sub="Placas de faturamento para quem vende pelo Catalogol. Conta só pedidos pagos aqui, por Pix ou cartão.">Premiações</Titulo>

      <section className={`${card} space-y-2`}>
        <p className="text-sm font-semibold text-zinc-500">Faturado pelo Catalogol</p>
        <p className="text-3xl font-extrabold tracking-tight">{total == null ? "…" : brl(t)}</p>
        {proxima ? (
          <>
            <div className="h-3 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] transition-all" style={{ width: `${Math.min(100, (t / proxima.meta) * 100)}%` }} /></div>
            <p className="text-sm text-zinc-500">Faltam <b>{brl(proxima.meta - t)}</b> para a {proxima.nome}.</p>
          </>
        ) : <p className="text-sm font-semibold text-emerald-700">🏆 Você conquistou todas as placas!</p>}
      </section>

      <div className="grid gap-5 md:grid-cols-3">
        {PLACAS.map((p) => {
          const ganhou = t >= p.meta;
          const pct = Math.min(100, (t / p.meta) * 100);
          return (
            <div key={p.meta} className={`${card} flex flex-col items-center text-center ${ganhou ? "!border-emerald-300 bg-emerald-50/50" : ""}`}>
              <div className="w-full max-w-[340px]" style={{ aspectRatio: "900 / 1240" }}>
                {semImg[p.img] ? <div className="grid h-full w-full place-items-center rounded-xl bg-zinc-100 px-3 text-xs font-semibold text-zinc-400">Foto da placa em breve</div> : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={p.img} alt={p.nome} onError={() => setSemImg((s) => ({ ...s, [p.img]: true }))} className={`block h-full w-full object-contain transition ${ganhou ? "" : "opacity-85 saturate-[.55]"}`} />
                )}
              </div>
              <p className="mt-1 text-lg font-extrabold">{p.nome}</p>
              <p className="text-sm text-zinc-500">{p.meta >= 1_000_000 ? "R$ 1 milhão" : `R$ ${p.meta / 1000} mil`} em pedidos pagos</p>
              {ganhou ? (
                <p className="mt-3 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700">✓ CONQUISTADA</p>
              ) : (
                <div className="mt-3 w-full max-w-[300px] space-y-1.5">
                  <p className="text-xs font-bold tracking-wide text-zinc-400">🔒 BLOQUEADA</p>
                  <div className="h-2 overflow-hidden rounded-full bg-zinc-100"><div className="h-full rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]" style={{ width: `${pct}%` }} /></div>
                  <p className="text-sm font-semibold text-zinc-600">Faltam {brl(p.meta - t)}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
