"use client";
import { useState } from "react";

const ITENS = [
  ["Preciso saber mexer com site?", "Não. Você entra no painel, coloca nome, logo, cor e preços, e a loja já está no ar."],
  ["Como o cliente faz o pedido?", "Ele escolhe as camisas no seu catálogo e o pedido chega pronto na sua conversa do WhatsApp."],
  ["Posso ter minha própria cor e logo?", "Sim. A loja usa a sua marca, as suas cores e os seus banners."],
  ["Tem ligas e escudos prontos?", "Sim. As principais ligas e os clubes já vêm com escudos e artes, é só escolher."],
  ["Posso cancelar quando quiser?", "Sim. No plano mensal você cancela quando quiser. No anual, você paga uma vez e economiza."],
  ["Como vejo antes de assinar?", "Abra a loja demonstração e navegue como o seu cliente navegaria."],
] as const;

export function Faq() {
  const [a, setA] = useState(0);
  return (
    <div className="mx-auto max-w-2xl divide-y divide-white/10 border-y border-white/10">
      {ITENS.map(([q, r], k) => (
        <div key={q}>
          <button onClick={() => setA(a === k ? -1 : k)} className="flex w-full items-center justify-between gap-4 py-5 text-left font-medium" aria-expanded={a === k}>
            {q}
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 transition-transform ${a === k ? "rotate-45 bg-white/10" : ""}`}>+</span>
          </button>
          <div className={`grid transition-all duration-300 ${a === k ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"}`}><p className="overflow-hidden text-white/60">{r}</p></div>
        </div>
      ))}
    </div>
  );
}
