"use client";
import { useState } from "react";
import { useLoja } from "./LojaContext";

/** Quem criou a conta antes de pedirmos o nome completo informa uma vez; depois some. */
export function PedeNome() {
  const { loja, db, recarrega } = useLoja();
  const [nome, setNome] = useState("");
  const [msg, setMsg] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    const limpo = nome.trim().replace(/\s+/g, " ");
    if (limpo.length < 5 || !limpo.includes(" ")) return setMsg("Digite seu nome e sobrenome.");
    setSalvando(true); setMsg("");
    const { error } = await db.from("lojas").update({ dono_nome: limpo }).eq("id", loja.id);
    setSalvando(false);
    if (error) return setMsg("Não consegui salvar. Tente de novo.");
    await recarrega();
  }

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-black/60 p-4 backdrop-blur-sm">
      <form onSubmit={salva} className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <h2 className="text-xl font-extrabold tracking-tight text-zinc-900">Qual é o seu nome?</h2>
        <p className="mt-1 text-sm text-zinc-600">Pra gente te atender direitinho quando precisar de ajuda.</p>
        <input value={nome} onChange={(e) => setNome(e.target.value)} autoFocus autoComplete="name" required placeholder="Nome completo" className="mt-4 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none focus:border-[#0A5CFF]" />
        {msg && <p className="mt-2 text-sm font-semibold text-red-600">{msg}</p>}
        <button disabled={salvando} className="mt-4 w-full rounded-xl bg-[#0A5CFF] py-3 text-[15px] font-bold text-white disabled:opacity-60">{salvando ? "Salvando..." : "Continuar"}</button>
      </form>
    </div>
  );
}
