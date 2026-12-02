"use client";
import { useState } from "react";
import { expandeTamanhos } from "@/lib/tamanhos";

const ADULTO = ["PP", "P", "M", "G", "GG", "2GG", "3G", "4G", "5G"];
const INFANTIL = ["16", "18", "20", "22", "24", "26", "28"];
const PADRAO = [...ADULTO, ...INFANTIL];

/** Lê o texto salvo ("S–4XL", "P, M, G"...) e devolve a lista de tamanhos em português. */
export function listaDeTamanhos(texto: string): string[] {
  return texto.trim() ? [...new Set(expandeTamanhos(texto))] : [];
}

/** Caixinhas com os tamanhos que o lojista tem; "Outro" permite digitar um tamanho que não está na lista. */
export default function SeletorTamanhos({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  const [outro, setOutro] = useState("");
  const marcados = listaDeTamanhos(valor);
  const extras = marcados.filter((t) => !PADRAO.includes(t));

  const grava = (lista: string[]) => {
    const ordem = [...PADRAO, ...lista.filter((t) => !PADRAO.includes(t))];
    onChange(ordem.filter((t) => lista.includes(t)).join(", "));
  };
  const alterna = (t: string) => grava(marcados.includes(t) ? marcados.filter((x) => x !== t) : [...marcados, t]);
  const adicionaOutro = () => {
    const t = outro.trim().toUpperCase();
    if (!t) return;
    if (!marcados.includes(t)) grava([...marcados, t]);
    setOutro("");
  };

  const caixa = (t: string) => {
    const on = marcados.includes(t);
    return (
      <button
        type="button"
        key={t}
        onClick={() => alterna(t)}
        aria-pressed={on}
        className={`min-w-12 rounded-lg border px-3 py-2 text-sm font-semibold transition ${on ? "border-transparent p-btn-primario" : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-500"}`}
      >
        {t}
      </button>
    );
  };

  return (
    <div className="mt-1 space-y-3">
      <div>
        <p className="mb-1 text-xs font-normal text-zinc-500">Adulto</p>
        <div className="flex flex-wrap gap-2">{ADULTO.map(caixa)}</div>
      </div>
      <div>
        <p className="mb-1 text-xs font-normal text-zinc-500">Infantil</p>
        <div className="flex flex-wrap gap-2">{INFANTIL.map(caixa)}</div>
      </div>
      {extras.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-normal text-zinc-500">Outros tamanhos</p>
          <div className="flex flex-wrap gap-2">{extras.map(caixa)}</div>
        </div>
      )}
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold">Outro:</span>
        <input
          value={outro}
          onChange={(e) => setOutro(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              adicionaOutro();
            }
          }}
          placeholder="ex.: 6G ou 38"
          maxLength={8}
          className="w-32 rounded-lg border border-zinc-300 p-2 text-sm font-normal"
        />
        <button type="button" onClick={adicionaOutro} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-50">Adicionar</button>
        {marcados.length > 0 && (
          <button type="button" onClick={() => onChange("")} className="ml-auto rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-zinc-200">Limpar</button>
        )}
      </div>
      <p className="text-xs font-normal text-zinc-500">{marcados.length ? `Disponíveis: ${marcados.join(", ")}` : "Nenhum tamanho marcado: o catálogo mostra P, M, G e GG."}</p>
    </div>
  );
}
