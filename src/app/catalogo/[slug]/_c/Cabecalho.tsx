"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Props = { slug: string; nome: string; logo: string | null; slogan: string | null; cor: string };

export default function Cabecalho({ slug, nome, logo, slogan, cor }: Props) {
  const router = useRouter();
  const [busca, setBusca] = useState(false);
  const [q, setQ] = useState("");
  const [qtd, setQtd] = useState(0);

  useEffect(() => {
    const le = () => {
      try {
        const itens = JSON.parse(localStorage.getItem(`catalogol:pedido:${slug}`) ?? "[]") as { qtd: number }[];
        setQtd(itens.reduce((s, i) => s + i.qtd, 0));
      } catch {}
    };
    le();
    window.addEventListener("storage", le);
    window.addEventListener("focus", le);
    window.addEventListener("catalogol:pedido", le);
    return () => {
      window.removeEventListener("storage", le);
      window.removeEventListener("focus", le);
      window.removeEventListener("catalogol:pedido", le);
    };
  }, [slug]);

  function envia(e: React.FormEvent) {
    e.preventDefault();
    router.push(`/catalogo/${slug}${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}#produtos`);
    setBusca(false);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto_1fr] items-center px-4 py-3">
        <div>
          <button aria-label="Buscar" onClick={() => setBusca((v) => !v)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-zinc-100">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
        </div>
        <Link href={`/catalogo/${slug}`} className="flex items-center gap-3">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={nome} className="h-11 w-auto max-w-[120px] object-contain" />
          )}
          <span className="text-left leading-tight">
            <span className="block text-lg font-extrabold tracking-tight">{nome}</span>
            {slogan && <span className="block text-[11px] font-semibold" style={{ color: cor }}>{slogan}</span>}
          </span>
        </Link>
        <div className="flex justify-end">
          <Link href={`/catalogo/${slug}/carrinho`} aria-label="Meu pedido" className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-zinc-100">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
            {qtd > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: cor }}>{qtd}</span>
            )}
          </Link>
        </div>
      </div>
      {busca && (
        <form onSubmit={envia} className="mx-auto max-w-6xl px-4 pb-3">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar camisa ou time..." className="w-full rounded-full border border-zinc-300 bg-white px-4 py-3 text-sm outline-none focus:border-zinc-900" />
        </form>
      )}
    </header>
  );
}
