"use client";
import { useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { card, Titulo } from "../ui";

// Para colocar as fotos: salve os arquivos em public/placas/ com estes nomes.
const PLACAS = [
  { meta: 100_000, nome: "Placa 100k", img: "/placas/100k.png" },
  { meta: 500_000, nome: "Placa 500k", img: "/placas/500k.png" },
  { meta: 1_000_000, nome: "Placa 1 milhão", img: "/placas/1m.png" },
] as const;

export default function Premiacoes() {
  const { db } = useLoja();
  const [total, setTotal] = useState<number | null>(null);
  const [semImg, setSemImg] = useState<Record<string, boolean>>({});

  useEffect(() => {
    db.rpc("faturamento_catalogol").then(({ data }: { data: number | null }) => setTotal(Number(data ?? 0)), () => setTotal(0));
  }, [db]);

  const t = total ?? 0;
  const proxima = PLACAS.find((p) => t < p.meta);

  return (
    <div className="max-w-4xl space-y-5">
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

      <div className="grid gap-4 sm:grid-cols-3">
        {PLACAS.map((p) => {
          const ganhou = t >= p.meta;
          return (
            <div key={p.meta} className={`${card} text-center ${ganhou ? "!border-emerald-300 bg-emerald-50/50" : ""}`}>
              <div className="mx-auto grid aspect-square w-full max-w-[200px] place-items-center overflow-hidden rounded-xl bg-zinc-100">
                {semImg[p.img] ? <span className="px-3 text-xs font-semibold text-zinc-400">Foto da placa em breve</span> : (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={p.img} alt={p.nome} onError={() => setSemImg((s) => ({ ...s, [p.img]: true }))} className={`h-full w-full object-contain ${ganhou ? "" : "opacity-50 grayscale"}`} />
                )}
              </div>
              <p className="mt-3 font-extrabold">{p.nome}</p>
              <p className="text-sm text-zinc-500">{p.meta >= 1_000_000 ? "R$ 1 milhão" : `R$ ${p.meta / 1000} mil`} em pedidos pagos</p>
              <p className={`mt-2 text-xs font-bold ${ganhou ? "text-emerald-700" : "text-zinc-400"}`}>{ganhou ? "✓ CONQUISTADA" : "BLOQUEADA"}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
