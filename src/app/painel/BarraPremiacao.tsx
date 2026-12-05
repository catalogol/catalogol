"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { PLACAS } from "@/lib/placas";
import { faturamentoPago } from "@/lib/faturamento";
import { useLoja } from "./LojaContext";

/** Barra minimalista no topo: quanto falta para a próxima placa de faturamento. */
export default function BarraPremiacao() {
  const { loja, db } = useLoja();
  const [total, setTotal] = useState<number | null>(null);
  useEffect(() => {
    faturamentoPago(db, loja.id).then(setTotal, () => setTotal(0));
  }, [db, loja.id]);
  if (total == null) return null;
  const prox = PLACAS.find((p) => total < p.meta);
  const pct = prox ? Math.min(100, (total / prox.meta) * 100) : 100;
  return (
    <Link href="/painel/premiacoes" title={prox ? `Faltam ${brl(prox.meta - total)} para a ${prox.nome}` : "Todas as placas conquistadas"} className="ml-auto hidden w-44 shrink-0 flex-col gap-1 sm:flex lg:w-56">
      <span className="flex items-baseline justify-between text-[11px] font-semibold text-zinc-500">
        <span>{brl(total)}</span>
        <span>{prox ? prox.curto : "🏆 Todas"}</span>
      </span>
      <span className="h-1.5 overflow-hidden rounded-full bg-zinc-200/80"><span className="block h-full rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] transition-all" style={{ width: `${pct}%` }} /></span>
    </Link>
  );
}
