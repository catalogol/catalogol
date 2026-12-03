"use client";
import { useEffect } from "react";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";

/** "Item removido · Desfazer": dá alguns segundos para o cliente recolocar a peça que tirou sem querer. */
export default function DesfazerRemocao({ item, onDesfazer, onFechar, className = "" }: { item: ItemPedido | null; onDesfazer: () => void; onFechar: () => void; className?: string }) {
  useEffect(() => {
    if (!item) return;
    const t = setTimeout(onFechar, 8000);
    return () => clearTimeout(t);
  }, [item, onFechar]);
  if (!item) return null;
  return (
    <div role="status" className={`flex items-center gap-3 rounded-2xl bg-zinc-900 px-4 py-3 text-sm text-white shadow-xl ${className}`}>
      <span className="min-w-0 flex-1 truncate"><b>{item.nome}</b> foi removido do pedido.</span>
      <button onClick={onDesfazer} className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wide text-zinc-900">Desfazer</button>
    </div>
  );
}
