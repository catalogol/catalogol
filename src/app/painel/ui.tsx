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
