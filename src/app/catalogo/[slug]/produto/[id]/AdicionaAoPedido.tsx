"use client";
import { useEffect, useState } from "react";
import { rastreia } from "@/lib/pixel";
import { brl } from "@/lib/format";
import { sugereTamanho } from "@/lib/tamanhos";

export type ItemPedido = { id: string; nome: string; preco: number | null; tamanho: string; qtd: number; foto?: string; personalizacao?: string };

const BENEFICIOS = [
  { t: "Envio para todo o Brasil", d: "M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 1 0 0-.01M17 19a1.5 1.5 0 1 0 0-.01" },
  { t: "Compra 100% segura", d: "M6 11V8a6 6 0 0 1 12 0v3M5 11h14v10H5z" },
  { t: "Atendimento no WhatsApp", d: "M4 20l1.3-4A8 8 0 1 1 8 18.7z", zap: true },
  { t: "Qualidade premium", d: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" },
];

function Ico({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function AdicionaAoPedido({
  slug,
  produto,
  tamanhos,
  cor,
  personalizacao: valorPers,
  estoque,
  mostrarWhats = true,
}: {
  slug: string;
  produto: { id: string; nome: string; preco: number | null; foto?: string };
  tamanhos: string[];
  cor: string;
  /** null = loja não oferece personalização; número = valor adicional (0 = grátis) */
  personalizacao: number | null;
  /** null = produto sem controle de estoque; senão, unidades por tamanho */
  estoque?: Record<string, number> | null;
  /** false = o lojista escondeu o WhatsApp: o benefício vira "Atendimento rápido". */
  mostrarWhats?: boolean;
}) {
  const [tamanho, setTamanho] = useState("");
  const [qtd, setQtd] = useState(1);
  const [pers, setPers] = useState(false);
  const [nome, setNome] = useState("");
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState("");
  const [prov, setProv] = useState(false);
  const [altura, setAltura] = useState("");
  const [peso, setPeso] = useState("");
  const [fav, setFav] = useState(false);
  const chaveFav = `catalogol:fav:${slug}`;

  useEffect(() => {
    try {
      setFav((JSON.parse(localStorage.getItem(chaveFav) ?? "[]") as string[]).includes(produto.id));
    } catch {}
  }, [chaveFav, produto.id]);

  const sugerido = peso ? sugereTamanho(tamanhos, Number(peso), altura ? Number(altura) : undefined) : null;

  function favorita() {
    try {
      const l = new Set<string>(JSON.parse(localStorage.getItem(chaveFav) ?? "[]"));
      if (l.has(produto.id)) l.delete(produto.id);
      else l.add(produto.id);
      localStorage.setItem(chaveFav, JSON.stringify([...l]));
      setFav(l.has(produto.id));
    } catch {}
  }

  function adiciona() {
    if (!tamanho) {
      setAviso("Escolha o tamanho para continuar.");
      return;
    }
    setAviso("");
    const preenchida = valorPers != null && pers && (nome.trim() !== "" || numero.trim() !== "");
    const personalizacao = preenchida ? [nome.trim() && `Nome: ${nome.trim()}`, numero.trim() && `Nº ${numero.trim()}`].filter(Boolean).join(" · ") : undefined;
    const chave = `catalogol:pedido:${slug}`;
    let itens: ItemPedido[] = [];
    try {
      itens = JSON.parse(localStorage.getItem(chave) ?? "[]");
    } catch {}
    if (estoque) {
      const disp = Math.max(0, Number(estoque[tamanho] ?? 0));
      const noCarrinho = itens.filter((i) => i.id === produto.id && i.tamanho === tamanho).reduce((s, i) => s + i.qtd, 0);
      if (noCarrinho + qtd > disp) {
        setAviso(disp <= 0 ? "Esse tamanho esgotou." : noCarrinho > 0 ? `Só temos ${disp} unidade(s) no tamanho ${tamanho} e você já tem ${noCarrinho} no carrinho.` : `Só temos ${disp} unidade(s) no tamanho ${tamanho}.`);
        return;
      }
    }
    const existente = itens.find((i) => i.id === produto.id && i.tamanho === tamanho && i.personalizacao === personalizacao);
    if (existente) existente.qtd += qtd;
    else itens.push({ ...produto, preco: produto.preco != null && personalizacao ? produto.preco + (valorPers ?? 0) : produto.preco, tamanho, qtd, ...(personalizacao ? { personalizacao } : {}) });
    try {
      localStorage.setItem(chave, JSON.stringify(itens));
      window.dispatchEvent(new CustomEvent("catalogol:pedido", { detail: { abrir: true } }));
      rastreia("AddToCart", { itens: [{ id: produto.id, nome: produto.nome, preco: produto.preco != null && personalizacao ? produto.preco + (valorPers ?? 0) : produto.preco, qtd }] });
    } catch {}
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="font-bold">{tamanho ? `Tamanho: ${tamanho}` : <>Tamanho <span className="text-red-600">*</span></>}</p>
          <button type="button" onClick={() => setProv(!prov)} className="flex items-center gap-1.5 text-sm font-bold" style={{ color: cor }}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 15l12-12 6 6-12 12zM7 11l2 2M10 8l2 2M13 5l2 2" /></svg>
            Provador virtual
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {tamanhos.map((t) => {
            const on = tamanho === t;
            const esgotado = !!estoque && Number(estoque[t] ?? 0) <= 0;
            return (
              <button key={t} disabled={esgotado} title={esgotado ? "Esgotado" : undefined} onClick={() => { setTamanho(t); setAviso(""); }} className={`h-12 min-w-14 rounded-xl border-2 px-4 text-sm font-semibold transition ${esgotado ? "cursor-not-allowed text-zinc-300 line-through" : ""}`} style={on && !esgotado ? { borderColor: cor, background: cor, color: "#fff" } : { borderColor: "#e4e4e7" }}>
                {t}
              </button>
            );
          })}
        </div>
        {estoque && tamanho && Number(estoque[tamanho] ?? 0) > 0 && Number(estoque[tamanho]) <= 3 && (
          <p className="mt-2 text-sm font-bold text-amber-600">Últimas {Number(estoque[tamanho])} unidade(s) neste tamanho!</p>
        )}
        {estoque && tamanhos.every((t) => Number(estoque[t] ?? 0) <= 0) && <p className="mt-2 text-sm font-bold text-red-600">Produto esgotado no momento.</p>}
        {prov && (
          <div className="mt-3 space-y-3 rounded-xl bg-zinc-100 p-4">
            <p className="text-sm text-zinc-600">Preencha peso (e altura) pra ver a sugestão</p>
            <div className="grid grid-cols-2 gap-3">
              <input value={altura} onChange={(e) => setAltura(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="Altura cm" inputMode="numeric" className="rounded-xl border border-zinc-300 bg-white p-3 text-sm" />
              <input value={peso} onChange={(e) => setPeso(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="Peso kg" inputMode="numeric" className="rounded-xl border border-zinc-300 bg-white p-3 text-sm" />
            </div>
            {sugerido && (
              <p className="text-sm">
                Seu tamanho ideal: <b style={{ color: cor }}>{sugerido}</b> —{" "}
                <button type="button" className="font-bold underline" style={{ color: cor }} onClick={() => { setTamanho(sugerido); setAviso(""); }}>selecionar</button>
              </p>
            )}
          </div>
        )}
        {aviso && <p className="mt-2 text-sm font-medium text-red-600">{aviso}</p>}
      </div>

      {valorPers != null && (
        <div className="rounded-xl border border-zinc-200">
          <button type="button" onClick={() => setPers(!pers)} className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-bold">
            <span>✎ Personalizar (nome/número){valorPers > 0 ? ` +${brl(valorPers)}` : " · grátis"}</span>
            <span>{pers ? "−" : "+"}</span>
          </button>
          {pers && (
            <div className="grid grid-cols-3 gap-2 border-t border-zinc-100 p-4">
              <input value={nome} onChange={(e) => setNome(e.target.value.slice(0, 14))} placeholder="Nome" className="col-span-2 rounded-lg border border-zinc-300 p-2.5 text-sm" />
              <input value={numero} onChange={(e) => setNumero(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="Nº" inputMode="numeric" className="rounded-lg border border-zinc-300 p-2.5 text-sm" />
              {valorPers > 0 && <p className="col-span-3 text-xs text-zinc-500">{brl(valorPers)} por camisa personalizada, somado ao valor do produto.</p>}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-3">
        <div className="flex h-14 items-center rounded-xl border border-zinc-300">
          <button aria-label="Menos" onClick={() => setQtd(Math.max(1, qtd - 1))} className="h-full w-11 text-xl">−</button>
          <span className="w-8 text-center font-bold">{qtd}</span>
          <button aria-label="Mais" onClick={() => setQtd(Math.min(99, qtd + 1))} className="h-full w-11 text-xl">+</button>
        </div>
        <button onClick={adiciona} className="h-14 flex-1 rounded-xl text-sm font-extrabold uppercase tracking-wide text-white transition hover:opacity-90" style={{ background: "var(--cor-botao, #000000)", color: "var(--cor-botao-texto, #fff)" }}>
          Adicionar ao carrinho
        </button>
      </div>

      <button type="button" onClick={favorita} className="flex items-center gap-2 text-sm font-semibold text-zinc-700">
        <svg viewBox="0 0 24 24" width="20" height="20" fill={fav ? "#dc2626" : "none"} stroke={fav ? "#dc2626" : "currentColor"} strokeWidth="1.8" aria-hidden><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z" /></svg>
        {fav ? "Nos favoritos" : "Adicionar aos favoritos"}
      </button>

      <div className="grid grid-cols-2 gap-3">
        {BENEFICIOS.map((b0) => { const b = b0.zap && !mostrarWhats ? { ...b0, t: "Atendimento rápido" } : b0; return (
          <div key={b.t} className="flex items-center gap-2 rounded-xl bg-zinc-100 px-3 py-3 text-xs font-semibold sm:text-sm" >
            <span style={{ color: cor }}><Ico d={b.d} /></span>
            {b.t}
          </div>
        ); })}
      </div>
    </div>
  );
}
