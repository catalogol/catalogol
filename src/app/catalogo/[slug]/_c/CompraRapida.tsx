"use client";
import { useState } from "react";
import { rastreia } from "@/lib/pixel";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";

/** Tamanhos e botão "Adicionar ao carrinho" direto no card do produto (home). */
export default function CompraRapida({
  slug,
  produto,
  tamanhos,
  estoque,
  cor,
}: {
  slug: string;
  produto: { id: string; nome: string; preco: number | null; foto?: string };
  tamanhos: string[];
  estoque?: Record<string, number> | null;
  cor: string;
}) {
  const [tamanho, setTamanho] = useState("");
  const [aviso, setAviso] = useState("");
  const [ok, setOk] = useState(false);
  const esgotado = (t: string) => !!estoque && Number(estoque[t] ?? 0) <= 0;
  if (tamanhos.length === 0) return null;

  function adiciona() {
    if (!tamanho) {
      setAviso("Escolha o tamanho.");
      return;
    }
    setAviso("");
    const chave = `catalogol:pedido:${slug}`;
    let itens: ItemPedido[] = [];
    try {
      itens = JSON.parse(localStorage.getItem(chave) ?? "[]");
    } catch {}
    if (estoque) {
      const disp = Math.max(0, Number(estoque[tamanho] ?? 0));
      const noCarrinho = itens.filter((i) => i.id === produto.id && i.tamanho === tamanho).reduce((s, i) => s + i.qtd, 0);
      if (noCarrinho + 1 > disp) {
        setAviso(disp <= 0 ? "Esse tamanho esgotou." : `Só temos ${disp} no tamanho ${tamanho}.`);
        return;
      }
    }
    const existente = itens.find((i) => i.id === produto.id && i.tamanho === tamanho && !i.personalizacao);
    if (existente) existente.qtd += 1;
    else itens.push({ ...produto, tamanho, qtd: 1 });
    try {
      localStorage.setItem(chave, JSON.stringify(itens));
      window.dispatchEvent(new CustomEvent("catalogol:pedido", { detail: { abrir: true } }));
      rastreia("AddToCart", { itens: [{ id: produto.id, nome: produto.nome, preco: produto.preco, qtd: 1 }] });
      setOk(true);
      setTimeout(() => setOk(false), 1800);
    } catch {}
  }

  return (
    <div className="mt-2">
      <div className="flex flex-wrap gap-1.5">
        {tamanhos.map((t) => (
          <button
            key={t}
            type="button"
            disabled={esgotado(t)}
            onClick={() => { setTamanho(t); setAviso(""); }}
            className={`min-w-8 rounded-md border px-1.5 py-1 text-xs font-bold transition ${esgotado(t) ? "cursor-not-allowed border-zinc-200 bg-zinc-50 text-zinc-300 line-through" : tamanho === t ? "text-white" : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500"}`}
            style={tamanho === t && !esgotado(t) ? { background: cor, borderColor: cor } : undefined}
          >
            {t}
          </button>
        ))}
      </div>
      {aviso && <p className="mt-1 text-xs font-semibold text-red-600">{aviso}</p>}
      <button type="button" onClick={adiciona} className="mt-2 w-full rounded-lg px-3 py-2.5 text-xs font-extrabold uppercase tracking-wide text-white sm:text-[13px]" style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}>
        {ok ? "Adicionado ✓" : "Adicionar ao carrinho"}
      </button>
    </div>
  );
}
