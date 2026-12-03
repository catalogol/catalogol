"use client";
// Cartão com brilho que segue o cursor.
export function Spot({ children, className = "", claro = false }: { children: React.ReactNode; className?: string; claro?: boolean }) {
  return (
    <div
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`); }}
      className={`group relative overflow-hidden rounded-3xl border transition-transform duration-300 hover:-translate-y-1 ${claro ? "border-[#0A5CFF]/15 bg-white shadow-[0_20px_50px_-25px_rgba(10,92,255,.35)]" : "border-white/10 bg-white/[0.03]"} ${className}`}>
      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: "radial-gradient(320px circle at var(--x) var(--y), rgba(10,92,255,.2), transparent 60%)" }} />
      <div className="relative">{children}</div>
    </div>
  );
}
