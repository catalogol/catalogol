"use client";
import { useState } from "react";

const ITENS = [
  ["Preciso saber mexer com site?", "Não. Você entra no painel, coloca nome, logo, cor e preços, e a loja já está no ar."],
  ["Como o cliente compra?", "Ele escolhe as camisas na sua loja e paga direto no site, por Pix ou cartão. O pedido cai no seu painel e você recebe o aviso na hora."],
  ["Posso ter minha própria cor e logo?", "Sim. A loja usa a sua marca, as suas cores e os seus banners."],
  ["Tem ligas e escudos prontos?", "Sim. As principais ligas e os clubes já vêm com os escudos, é só escolher."],
  ["E se eu não tiver fornecedor?", "Sem problema. A Catalogol tem um fornecedor internacional de confiança, e o catálogo inteiro dele já fica conectado à sua loja."],
  ["Já tenho loja ou catálogo. Dá pra trazer meus produtos?", "Dá para analisar. Abra um chamado no suporte, dentro do painel, e conte de onde você vem (outra plataforma, planilha, site do fornecedor). A nossa equipe estuda o seu caso e vê como consegue ajudar a puxar os seus produtos."],
  ["Posso cancelar quando quiser?", "Sim. No plano mensal você cancela quando quiser. No anual, você paga uma vez e economiza."],
  ["Como vejo antes de assinar?", "Abra a loja demonstração e navegue como o seu cliente navegaria."],
] as const;

export function Faq() {
  const [a, setA] = useState(0);
  return (
    <div className="mx-auto max-w-2xl divide-y divide-[#0A5CFF]/15 border-y border-[#0A5CFF]/15">
      {ITENS.map(([q, r], k) => (
        <div key={q}>
          <button onClick={() => setA(a === k ? -1 : k)} className="flex w-full items-center justify-between gap-4 py-5 text-left font-semibold" aria-expanded={a === k}>
            {q}
            <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#0A5CFF]/25 text-[#0A5CFF] transition-transform ${a === k ? "rotate-45 bg-[#0A5CFF] text-white" : ""}`}>+</span>
          </button>
          <div className={`grid transition-all duration-300 ${a === k ? "grid-rows-[1fr] pb-5" : "grid-rows-[0fr]"}`}><p className="overflow-hidden text-[#0B1020]/65">{r}</p></div>
        </div>
      ))}
    </div>
  );
}
