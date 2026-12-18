"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";
import DesfazerRemocao from "./DesfazerRemocao";

/** Barra lateral do pedido: abre sozinha quando o cliente adiciona uma camisa. */
export default function CarrinhoLateral({ slug, cor }: { slug: string; cor: string }) {
  const chave = `catalogol:pedido:${slug}`;
  const [aberto, setAberto] = useState(false);
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [removido, setRemovido] = useState<{ item: ItemPedido; idx: number } | null>(null);

  const le = useCallback(() => {
    try {
      setItens(JSON.parse(localStorage.getItem(chave) ?? "[]"));
    } catch {
      setItens([]);
    }
  }, [chave]);

  useEffect(() => {
    const aoMudar = (e: Event) => {
      le();
      if ((e as CustomEvent).detail?.abrir) setAberto(true);
    };
    const abre = () => {
      le();
      setAberto(true);
    };
    window.addEventListener("catalogol:pedido", aoMudar);
    window.addEventListener("catalogol:abrir-carrinho", abre);
    return () => {
      window.removeEventListener("catalogol:pedido", aoMudar);
      window.removeEventListener("catalogol:abrir-carrinho", abre);
    };
  }, [le]);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", esc);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", esc);
      document.body.style.overflow = antes;
    };
  }, [aberto]);

  function grava(novos: ItemPedido[]) {
    setItens(novos);
    try {
      localStorage.setItem(chave, JSON.stringify(novos));
      window.dispatchEvent(new Event("catalogol:pedido"));
    } catch {}
  }

  const qtd = itens.reduce((s, i) => s + i.qtd, 0);
  const total = itens.reduce((s, i) => s + (i.preco ?? 0) * i.qtd, 0);
  const semPreco = itens.some((i) => i.preco == null);

  return (
    <div className={`fixed inset-0 z-50 ${aberto ? "" : "pointer-events-none"}`} aria-hidden={!aberto}>
      <div onClick={() => setAberto(false)} className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${aberto ? "opacity-100" : "opacity-0"}`} />
      <aside
        role="dialog"
        aria-label="Meu pedido"
        className={`absolute right-0 top-0 flex h-full w-full max-w-[420px] flex-col bg-white shadow-2xl transition-transform duration-300 ${aberto ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <p className="flex items-center gap-3 text-lg font-bold">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
            {qtd} {qtd === 1 ? "item" : "itens"}
          </p>
          <button aria-label="Fechar" onClick={() => setAberto(false)} className="flex h-9 w-9 items-center justify-center rounded-full text-2xl hover:bg-zinc-100">×</button>
        </div>

        <ul className="flex-1 divide-y divide-zinc-100 overflow-y-auto px-5">
          {itens.length === 0 && <li className="py-16 text-center text-zinc-500">Seu pedido está vazio.</li>}
          {itens.map((i, idx) => (
            <li key={i.id + i.tamanho + (i.personalizacao ?? "")} className="flex gap-4 py-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {i.foto ? <img src={i.foto} alt="" className="h-24 w-20 shrink-0 rounded-md bg-zinc-100 object-cover" /> : <div className="h-24 w-20 shrink-0 rounded-md bg-zinc-100" />}
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[15px] font-medium leading-snug">{i.nome}</p>
                  <p className="shrink-0 text-sm font-bold" style={{ color: `var(--cor-preco, ${cor})` }}>{brl(i.preco)}</p>
                </div>
                <p className="mt-1 text-sm text-zinc-500">
                  Tamanho {i.tamanho}
                  {i.personalizacao ? ` · ${i.personalizacao}` : ""}
                </p>
                <div className="mt-3 flex items-center gap-4">
                  <div className="flex items-center rounded-lg border border-zinc-300">
                    <button aria-label="Diminuir" className="h-9 w-9 text-lg" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: Math.max(1, x.qtd - 1) } : x)))}>−</button>
                    <span className="w-8 text-center text-sm font-semibold">{i.qtd}</span>
                    <button aria-label="Aumentar" className="h-9 w-9 text-lg" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: x.qtd + 1 } : x)))}>+</button>
                  </div>
                  <button className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-600 transition hover:bg-red-50 hover:text-red-600" onClick={() => { setRemovido({ item: i, idx }); grava(itens.filter((_, k) => k !== idx)); }}>Remover</button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <DesfazerRemocao
          item={removido?.item ?? null}
          onFechar={() => setRemovido(null)}
          onDesfazer={() => { if (!removido) return; const novo = [...itens]; novo.splice(Math.min(removido.idx, novo.length), 0, removido.item); grava(novo); setRemovido(null); }}
          className="mx-5 mb-3"
        />
        <div className="space-y-3 border-t border-zinc-200 px-5 py-5">
          {!semPreco && itens.length > 0 && (
            <div className="flex items-baseline justify-between">
              <span className="text-sm uppercase tracking-wide text-zinc-500">Total</span>
              <span className="text-2xl font-extrabold">{brl(total)}</span>
            </div>
          )}
          <Link
            href={`/catalogo/${slug}/carrinho`}
            onClick={() => setAberto(false)}
            aria-disabled={itens.length === 0}
            className={`block rounded-lg py-4 text-center text-sm font-extrabold uppercase tracking-widest text-white ${itens.length === 0 ? "pointer-events-none opacity-40" : ""}`}
            style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}
          >
            Finalizar compra
          </Link>
          <button onClick={() => setAberto(false)} className="w-full rounded-lg bg-zinc-900 py-4 text-sm font-extrabold uppercase tracking-widest text-white">
            ‹ Continuar comprando
          </button>
        </div>
      </aside>
    </div>
  );
}
