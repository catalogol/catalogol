export const card = "rounded-xl border border-zinc-200 bg-white p-4 shadow-sm";
export const campo = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-900";
export const btn = "rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-semibold hover:bg-zinc-50 disabled:opacity-50";
export const btnPreto = "rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50";

export function Titulo({ children, acoes }: { children: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-bold">{children}</h1>
      <div className="flex flex-wrap gap-2">{acoes}</div>
    </div>
  );
}

export function Selo({ cor, children }: { cor: "verde" | "cinza" | "amarelo" | "vermelho"; children: React.ReactNode }) {
  const c = { verde: "bg-emerald-100 text-emerald-800", cinza: "bg-zinc-200 text-zinc-700", amarelo: "bg-amber-100 text-amber-800", vermelho: "bg-red-100 text-red-800" }[cor];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${c}`}>{children}</span>;
}
