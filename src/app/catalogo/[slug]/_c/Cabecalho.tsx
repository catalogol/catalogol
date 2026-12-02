"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type Item = { nome: string; href: string };
type Props = { slug: string; nome: string; logo: string | null; cor: string; categorias: Item[]; times: Item[] };

export default function Cabecalho({ slug, nome, logo, cor, categorias, times }: Props) {
  const router = useRouter();
  const [busca, setBusca] = useState(false);
  const [q, setQ] = useState("");
  const [qtd, setQtd] = useState(0);
  const [aberto, setAberto] = useState<"categorias" | "times" | null>(null);
  const [menu, setMenu] = useState(false);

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

  const link = "px-3 py-2 text-[15px] font-semibold text-white/90 hover:text-white";
  const setinha = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="ml-1 inline"><path d="m6 9 6 6 6-6" /></svg>;
  const dropdown = (chave: "categorias" | "times", rotulo: string, itens: Item[]) =>
    itens.length > 0 && (
      <div className="relative" onMouseEnter={() => setAberto(chave)} onMouseLeave={() => setAberto(null)}>
        <button className={link} onClick={() => setAberto(aberto === chave ? null : chave)} aria-expanded={aberto === chave}>
          {rotulo}{setinha}
        </button>
        {aberto === chave && (
          <ul className="absolute left-1/2 top-full z-40 max-h-80 w-56 -translate-x-1/2 overflow-y-auto rounded-xl border border-white/10 bg-[#1b1b1b] py-2 shadow-xl">
            {itens.map((i) => (
              <li key={i.nome}>
                <Link href={i.href} onClick={() => setAberto(null)} className="block px-4 py-2 text-sm font-medium text-white/90 hover:bg-white/10 hover:text-white">{i.nome}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );

  const icone = "flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/10";
  return (
    <header className="sticky top-0 z-30 bg-[#111]">
      <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
        <button aria-label="Menu" onClick={() => setMenu((v) => !v)} className={`${icone} md:hidden`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <Link href={`/catalogo/${slug}`} className="flex shrink-0 items-center">
          {logo ? (
            // Com logotipo, mostra só a logo. Sem ela, só o nome da loja, até o lojista enviar a logotipo.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={nome} className="h-12 w-auto max-w-[180px] object-contain" />
          ) : (
            <span className="text-lg font-extrabold tracking-tight text-white">{nome}</span>
          )}
        </Link>
        <nav className="hidden flex-1 items-center justify-center md:flex">
          <Link href={`/catalogo/${slug}`} className={link}>Início</Link>
          {dropdown("categorias", "Categorias", categorias)}
          {dropdown("times", "Times", times)}
          <Link href={`/catalogo/${slug}/carrinho`} className={link}>Meu pedido</Link>
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button aria-label="Buscar" onClick={() => setBusca((v) => !v)} className={icone}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
          <Link href={`/catalogo/${slug}/carrinho`} aria-label="Meu pedido" className={`${icone} relative`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
            {qtd > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: cor }}>{qtd}</span>
            )}
          </Link>
        </div>
      </div>
      {menu && (
        <nav className="max-h-[70vh] space-y-1 overflow-y-auto border-t border-white/10 px-4 py-3 md:hidden">
          <Link href={`/catalogo/${slug}`} onClick={() => setMenu(false)} className="block py-2 font-semibold text-white">Início</Link>
          {categorias.length > 0 && <p className="pt-2 text-xs font-bold uppercase tracking-wide text-white/50">Categorias</p>}
          {categorias.map((c) => <Link key={c.nome} href={c.href} onClick={() => setMenu(false)} className="block py-1.5 text-white/90">{c.nome}</Link>)}
          {times.length > 0 && <p className="pt-2 text-xs font-bold uppercase tracking-wide text-white/50">Times</p>}
          {times.map((c) => <Link key={c.nome} href={c.href} onClick={() => setMenu(false)} className="block py-1.5 text-white/90">{c.nome}</Link>)}
          <Link href={`/catalogo/${slug}/carrinho`} onClick={() => setMenu(false)} className="block pt-3 font-semibold text-white">Meu pedido</Link>
        </nav>
      )}
      {busca && (
        <form onSubmit={envia} className="mx-auto max-w-6xl px-4 pb-3">
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar camisa ou time..." className="w-full rounded-full border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 outline-none focus:border-zinc-900" />
        </form>
      )}
    </header>
  );
}
