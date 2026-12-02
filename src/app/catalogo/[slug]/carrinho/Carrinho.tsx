"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { brl, whatsappInternacional } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";

export default function Carrinho({ lojaId, slug, nomeLoja, whatsapp }: { lojaId: string; slug: string; nomeLoja: string; whatsapp: string | null }) {
  const chave = `catalogol:pedido:${slug}`;
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [nome, setNome] = useState("");

  useEffect(() => {
    try {
      setItens(JSON.parse(localStorage.getItem(chave) ?? "[]"));
    } catch {}
  }, [chave]);

  function grava(novos: ItemPedido[]) {
    setItens(novos);
    try {
      localStorage.setItem(chave, JSON.stringify(novos));
    } catch {}
  }

  const total = itens.reduce((s, i) => s + (i.preco ?? 0) * i.qtd, 0);
  const temPrecoFaltando = itens.some((i) => i.preco == null);

  const linhas = itens.map((i) => `• ${i.qtd}x ${i.nome} (${i.tamanho})${i.personalizacao ? ` [${i.personalizacao}]` : ""}${i.preco != null ? ` - ${brl(i.preco * i.qtd)}` : ""}`);
  const texto = [
    `Olá! Quero fazer um pedido na ${nomeLoja}:`,
    "",
    ...linhas,
    "",
    ...(total > 0 && !temPrecoFaltando ? [`Total: ${brl(total)}`] : []),
    ...(nome.trim() ? [`Nome: ${nome.trim()}`] : []),
  ].join("\n");
  // Registra o pedido para o lojista acompanhar no painel (não bloqueia o WhatsApp se falhar).
  function registra() {
    if (itens.length === 0) return;
    supabaseBrowser()
      .from("pedidos")
      .insert({ loja_id: lojaId, itens: itens.map((i) => ({ nome: i.nome, tamanho: i.tamanho, qtd: i.qtd, preco: i.preco })), total: temPrecoFaltando ? null : total, cliente_nome: nome.trim() || null })
      .then(() => {});
  }
  const link = whatsapp ? `https://wa.me/${whatsappInternacional(whatsapp)}?text=${encodeURIComponent(texto)}` : null;

  return (
    <main className="mx-auto max-w-xl space-y-4 p-4">
      <Link href={`/catalogo/${slug}`} className="text-sm underline">← Continuar escolhendo</Link>
      <h1 className="text-xl font-bold">Meu pedido</h1>
      {itens.length === 0 && <p className="text-zinc-500">Seu pedido está vazio.</p>}
      <ul className="divide-y rounded border">
        {itens.map((i, idx) => (
          <li key={i.id + i.tamanho + (i.personalizacao ?? "")} className="flex items-center gap-3 p-3 text-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {i.foto && <img src={i.foto} alt="" className="h-14 w-14 rounded object-cover" />}
            <div className="flex-1">
              <p>{i.nome}</p>
              <p className="text-zinc-500">Tamanho {i.tamanho} · {brl(i.preco)}</p>
              {i.personalizacao && <p className="text-xs text-zinc-500">{i.personalizacao}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button className="rounded border px-2" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: Math.max(1, x.qtd - 1) } : x)))}>−</button>
              {i.qtd}
              <button className="rounded border px-2" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: x.qtd + 1 } : x)))}>+</button>
              <button className="ml-2 text-xs underline" onClick={() => grava(itens.filter((_, k) => k !== idx))}>Remover</button>
            </div>
          </li>
        ))}
      </ul>
      {itens.length > 0 && (
        <>
          {!temPrecoFaltando && <p className="text-right text-lg font-bold">Total: {brl(total)}</p>}
          <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome (opcional)" className="w-full rounded border p-3" />
          {link ? (
            <a href={link} onClick={registra} target="_blank" rel="noreferrer" className="block rounded bg-green-600 p-3 text-center font-semibold text-white">
              Enviar pedido pelo WhatsApp
            </a>
          ) : (
            <p className="text-sm text-red-600">Esta loja ainda não configurou o WhatsApp.</p>
          )}
        </>
      )}
    </main>
  );
}
