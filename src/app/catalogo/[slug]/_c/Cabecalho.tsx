"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { textoSobre } from "@/lib/cores";

type Item = { nome: string; href: string };
type Props = { slug: string; nome: string; logo: string | null; logoAltura?: number; cor: string; fundo: string; corMenu?: string | null; categorias: Item[]; clubes: Item[]; selecoes: Item[]; buscar?: string };

export default function Cabecalho({ slug, nome, logo, logoAltura = 44, cor, fundo, corMenu, categorias, clubes, selecoes, buscar = "Buscar camisa ou time..." }: Props) {
  const claro = textoSobre(fundo) === "#111"; // fundo claro: textos escuros
  const router = useRouter();
  const [busca, setBusca] = useState(false);
  const [q, setQ] = useState("");
  const [qtd, setQtd] = useState(0);
  const [aberto, setAberto] = useState<"clubes" | "selecoes" | null>(null);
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

  const txt = claro ? "text-zinc-900" : "text-white";
  const suave = claro ? "text-zinc-600" : "text-white/50";
  const hover = claro ? "hover:bg-black/5" : "hover:bg-white/10";
  const link = `whitespace-nowrap px-3 py-2 text-[15px] font-semibold ${claro ? "text-zinc-800 hover:text-black" : "text-white/90 hover:text-white"}`;
  const setinha = <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="ml-1 inline-block align-middle"><path d="m6 9 6 6 6-6" /></svg>;
  const dropdown = (chave: "clubes" | "selecoes", rotulo: string, itens: Item[]) =>
    itens.length > 0 && (
      <div className="relative" onMouseEnter={() => setAberto(chave)} onMouseLeave={() => setAberto(null)}>
        <button className={link} onClick={() => setAberto(aberto === chave ? null : chave)} aria-expanded={aberto === chave}>
          {rotulo}{setinha}
        </button>
        {aberto === chave && (
          <ul className={`absolute left-1/2 top-full z-40 max-h-80 w-56 -translate-x-1/2 overflow-y-auto rounded-xl border ${claro ? "border-zinc-200 bg-white" : "border-white/10 bg-[#1b1b1b]"} py-2 shadow-xl`}>
            {itens.map((i) => (
              <li key={i.nome}>
                <Link href={i.href} onClick={() => setAberto(null)} className={`block px-4 py-2 text-sm font-medium ${claro ? "text-zinc-800" : "text-white/90"} ${hover}`}>{i.nome}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    );

  const icone = `flex h-10 w-10 items-center justify-center rounded-full ${txt} ${hover}`;
  return (
    <header className={`sticky top-0 z-30 ${claro ? "border-b border-zinc-200" : ""}`} style={{ background: fundo, ...(corMenu ? { ["--menu-txt" as string]: corMenu } : {}) }} data-menu-cor={corMenu ? "1" : undefined}>
      <div className="mx-auto flex w-full max-w-[2200px] items-center gap-4 px-4 py-3 lg:px-10 xl:px-14">
        <button aria-label="Menu" onClick={() => setMenu((v) => !v)} className={`${icone} md:hidden`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <Link href={`/catalogo/${slug}`} className="flex shrink-0 flex-col items-start">
          {logo ? (
            // Com logotipo, mostra só a logo. Sem ela, só o nome da loja, até o lojista enviar a logotipo.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={nome} style={{ height: logoAltura, maxWidth: "min(58vw, 340px)" }} className="w-auto object-contain" />
          ) : (
            <span className={`text-lg font-extrabold leading-none tracking-tight ${txt}`}>{nome}</span>
          )}
          <span className={`mt-1 flex items-center gap-1.5 text-[11px] font-semibold leading-none ${suave}`}>
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
            Online agora
          </span>
        </Link>
        <nav className="hidden flex-1 items-center justify-center md:flex">
          <Link href={`/catalogo/${slug}`} className={link}>Início</Link>
          {dropdown("clubes", "Clubes", clubes)}
          {dropdown("selecoes", "Seleções", selecoes)}
          {categorias.map((c) => <Link key={c.nome} href={c.href} className={link}>{c.nome}</Link>)}
          <Link href={`/catalogo/${slug}/carrinho`} className={link}>Meu pedido</Link>
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button aria-label="Buscar" onClick={() => setBusca((v) => !v)} className={icone}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
          <Link href={`/catalogo/${slug}/rastreio`} aria-label="Rastrear pedido" title="Rastrear pedido" className={icone}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h11v10H3z" /><path d="M14 9h4l3 3v4h-7" /><circle cx="7" cy="17.5" r="1.7" /><circle cx="17" cy="17.5" r="1.7" /></svg>
          </Link>
          <Link href={`/catalogo/${slug}/carrinho`} aria-label="Meu pedido" className={`${icone} relative`} onClick={(e) => { e.preventDefault(); window.dispatchEvent(new Event("catalogol:abrir-carrinho")); }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 7h12l-1 13H7L6 7Z" /><path d="M9 7a3 3 0 0 1 6 0" /></svg>
            {qtd > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold text-white" style={{ background: cor }}>{qtd}</span>
            )}
          </Link>
        </div>
      </div>
      {menu && (
        <nav className={`max-h-[70vh] space-y-1 overflow-y-auto border-t px-4 py-3 md:hidden ${claro ? "border-zinc-200" : "border-white/10"}`}>
          <Link href={`/catalogo/${slug}`} onClick={() => setMenu(false)} className={`block py-2 font-semibold ${txt}`}>Início</Link>
          {clubes.length > 0 && <p className={`pt-2 text-xs font-bold uppercase tracking-wide ${suave}`}>Clubes</p>}
          {clubes.map((c) => <Link key={c.nome} href={c.href} onClick={() => setMenu(false)} className={`block py-1.5 ${txt}`}>{c.nome}</Link>)}
          {selecoes.length > 0 && <p className={`pt-2 text-xs font-bold uppercase tracking-wide ${suave}`}>Seleções</p>}
          {selecoes.map((c) => <Link key={c.nome} href={c.href} onClick={() => setMenu(false)} className={`block py-1.5 ${txt}`}>{c.nome}</Link>)}
          {categorias.length > 0 && <p className={`pt-2 text-xs font-bold uppercase tracking-wide ${suave}`}>Categorias</p>}
          {categorias.map((c) => <Link key={c.nome} href={c.href} onClick={() => setMenu(false)} className={`block py-1.5 ${txt}`}>{c.nome}</Link>)}
          <Link href={`/catalogo/${slug}/carrinho`} onClick={() => setMenu(false)} className={`block pt-3 font-semibold ${txt}`}>Meu pedido</Link>
          <Link href={`/catalogo/${slug}/rastreio`} onClick={() => setMenu(false)} className={`block pt-2 font-semibold ${txt}`}>Rastrear pedido</Link>
        </nav>
      )}
      {busca && (
        <form onSubmit={envia} role="search" className="mx-auto flex w-full max-w-[2200px] items-center gap-2 px-4 pb-3 lg:px-10 xl:px-14">
          <input type="search" enterKeyHint="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={buscar} className="min-w-0 flex-1 rounded-full border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-900 outline-none focus:border-zinc-900 sm:text-sm" />
          <button type="submit" className="shrink-0 rounded-full px-5 py-3 text-sm font-bold" style={{ background: cor, color: textoSobre(cor) }}>Buscar</button>
        </form>
      )}
    </header>
  );
}
