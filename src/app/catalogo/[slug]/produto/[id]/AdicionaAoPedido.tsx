"use client";
import { useState } from "react";
import Link from "next/link";

export type ItemPedido = { id: string; nome: string; preco: number | null; tamanho: string; qtd: number; foto?: string };

export default function AdicionaAoPedido({
  slug,
  produto,
  tamanhos,
}: {
  slug: string;
  produto: { id: string; nome: string; preco: number | null; foto?: string };
  tamanhos: string[];
}) {
  const [tamanho, setTamanho] = useState("");
  const [feito, setFeito] = useState(false);

  function adiciona() {
    if (!tamanho) return alert("Escolha o tamanho.");
    const chave = `catalogol:pedido:${slug}`;
    let itens: ItemPedido[] = [];
    try {
      itens = JSON.parse(localStorage.getItem(chave) ?? "[]");
    } catch {}
    const existente = itens.find((i) => i.id === produto.id && i.tamanho === tamanho);
    if (existente) existente.qtd += 1;
    else itens.push({ ...produto, tamanho, qtd: 1 });
    try {
      localStorage.setItem(chave, JSON.stringify(itens));
    } catch {}
    setFeito(true);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Tamanho</p>
      <div className="flex flex-wrap gap-2">
        {tamanhos.map((t) => (
          <button key={t} onClick={() => { setTamanho(t); setFeito(false); }} className={`min-w-12 rounded border px-3 py-2 text-sm ${tamanho === t ? "bg-zinc-900 text-white" : ""}`}>
            {t}
          </button>
        ))}
      </div>
      <button onClick={adiciona} className="w-full rounded p-3 font-semibold text-white" style={{ background: "var(--cor)" }}>
        Adicionar ao pedido
      </button>
      {feito && (
        <p className="text-sm">
          Adicionado! <Link className="font-semibold underline" href={`/catalogo/${slug}/carrinho`}>Ver meu pedido</Link>
        </p>
      )}
    </div>
  );
}
