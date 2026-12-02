export const card = "rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm";
export const campo = "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 outline-none";
export const btn = "rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50";
export const btnPreto = "p-btn-primario rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

export function Titulo({ children, acoes, sub }: { children: React.ReactNode; acoes?: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900">{children}</h1>
        {sub && <p className="mt-1 text-sm text-zinc-500">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{acoes}</div>
    </div>
  );
}

export function Selo({ cor, children }: { cor: "verde" | "cinza" | "amarelo" | "vermelho" | "azul"; children: React.ReactNode }) {
  const c = {
    verde: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    cinza: "bg-zinc-100 text-zinc-600 ring-zinc-400/25",
    amarelo: "bg-amber-50 text-amber-700 ring-amber-600/25",
    vermelho: "bg-red-50 text-red-700 ring-red-600/20",
    azul: "bg-blue-50 text-[#0a5cff] ring-blue-600/20",
  }[cor];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${c}`}>{children}</span>;
}

const ICONES_ACAO = {
  subir: "M12 19V5M5 12l7-7 7 7",
  descer: "M12 5v14M19 12l-7 7-7-7",
  remover: "M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3",
} as const;

/** Botão de ação pequeno com ícone, no lugar dos links sublinhados. */
export function Acao({ tipo, onClick, disabled, rotulo }: { tipo: keyof typeof ICONES_ACAO; onClick: () => void; disabled?: boolean; rotulo?: string }) {
  const nome = rotulo ?? { subir: "Subir", descer: "Descer", remover: "Remover" }[tipo];
  const perigo = tipo === "remover";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={nome}
      title={nome}
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:pointer-events-none disabled:opacity-35 ${perigo ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-zinc-100 text-zinc-700 hover:bg-blue-50 hover:text-[#0a5cff]"}`}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={ICONES_ACAO[tipo]} />
      </svg>
      {nome}
    </button>
  );
}
