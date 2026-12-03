"use client";
// Cartão com brilho que segue o cursor.
export function Spot({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--x", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--y", `${e.clientY - r.top}px`); }}
      className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03] ${className}`}>
      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: "radial-gradient(320px circle at var(--x) var(--y), rgba(10,92,255,.22), transparent 60%)" }} />
      <div className="relative">{children}</div>
    </div>
  );
}
