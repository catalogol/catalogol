"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { slugify, soDigitos } from "@/lib/format";
import { LojaCtx, type LojaPainel } from "./LojaContext";

const SUB_PRODUTOS = [
  { href: "/painel/produtos", rotulo: "Todos os produtos" },
  { href: "/painel/produtos/importar", rotulo: "Importar do Yupoo" },
  { href: "/painel/produtos/valores", rotulo: "Alterar valores" },
  { href: "/painel/produtos/automatico", rotulo: "Atualização automática" },
];

const MENU = [
  { href: "/painel", rotulo: "Início", icone: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" },
  { href: "/painel/pedidos", rotulo: "Pedidos", icone: "M6 2h12l2 5v14H4V7zM4 7h16M9 11h6" },
  { href: "/painel/produtos", rotulo: "Produtos", icone: "M20 7l-8-4-8 4v10l8 4 8-4zM4 7l8 4 8-4M12 11v10" },
  { href: "/painel/aparencia", rotulo: "Aparência", icone: "M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.2-1.6-.4-1 .2-2.4 1.6-2.4H17a4 4 0 0 0 4-4c0-5-4-10-9-10zM7.5 11h.01M10 7.5h.01M14 7.5h.01" },
  { href: "/painel/configuracoes", rotulo: "Configurações", icone: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" },
];

function Icone({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const caminho = usePathname();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "sem-loja" | "ok">("carregando");
  const [loja, setLoja] = useState<LojaPainel | null>(null);
  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState("");

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    setEmail(sessao.session.user.email ?? "");
    const { data: l } = await db.from("lojas").select("id,slug,nome,logo_url,cor_principal,whatsapp,ativa,plano,pago_ate,banners").eq("dono_id", sessao.session.user.id).maybeSingle();
    db.rpc("eh_admin").then((r: { data: unknown }) => setAdmin(!!r.data));
    setLoja((l as LojaPainel) ?? null);
    setEstado(l ? "ok" : "sem-loja");
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  useEffect(() => setAberto(false), [caminho]);

  async function criaLoja(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data: sessao } = await db.auth.getSession();
    const nome = String(f.get("nome")).trim();
    const slug = slugify(String(f.get("slug") || nome));
    const { error } = await db.from("lojas").insert({ dono_id: sessao.session!.user.id, nome, slug, whatsapp: soDigitos(String(f.get("whatsapp"))) });
    if (error) setMsg(error.code === "23505" ? "Esse endereço já está em uso, escolha outro." : error.message);
    else carrega();
  }

  async function sair() {
    await db.auth.signOut();
    router.replace("/entrar");
  }

  if (estado === "carregando") return <div className="painel grid place-items-center text-sm text-zinc-500">Carregando...</div>;

  if (estado === "sem-loja" || !loja) {
    return (
      <div className="painel grid place-items-center p-4">
        <form onSubmit={criaLoja} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
          <h1 className="text-xl font-bold">Crie sua loja</h1>
          <input name="nome" required placeholder="Nome da loja" className="w-full rounded-lg border border-zinc-300 p-3" />
          <input name="slug" placeholder="Endereço (ex.: minhaloja)" className="w-full rounded-lg border border-zinc-300 p-3" />
          <input name="whatsapp" required placeholder="WhatsApp com DDD (ex.: 21999999999)" className="w-full rounded-lg border border-zinc-300 p-3" />
          <button className="w-full rounded-lg bg-zinc-900 p-3 font-semibold text-white">Criar loja</button>
          {msg && <p className="text-sm text-red-600">{msg}</p>}
        </form>
      </div>
    );
  }

  const ativo = (href: string) => (href === "/painel" ? caminho === "/painel" : caminho.startsWith(href));
  const nav = (
    <nav className="flex flex-col gap-0.5 p-3">
      {MENU.map((m) => (
        <div key={m.href}>
          <Link href={m.href} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${ativo(m.href) && !m.href.endsWith("/produtos") ? "bg-white text-zinc-900 shadow-sm" : m.href.endsWith("/produtos") && caminho.startsWith("/painel/produtos") ? "text-zinc-900" : "text-zinc-600 hover:bg-zinc-200/70"}`}>
            <Icone d={m.icone} />
            {m.rotulo}
          </Link>
          {m.href.endsWith("/produtos") && caminho.startsWith("/painel/produtos") && (
            <div className="ml-5 mt-0.5 flex flex-col gap-0.5 border-l border-zinc-300 pl-3">
              {SUB_PRODUTOS.map((s) => {
                const sub = SUB_PRODUTOS.slice(1).some((x) => caminho.startsWith(x.href));
                const on = s.href === "/painel/produtos" ? !sub : caminho.startsWith(s.href);
                return (
                  <Link key={s.href} href={s.href} className={`rounded-lg px-3 py-1.5 text-sm ${on ? "bg-white font-medium text-zinc-900 shadow-sm" : "text-zinc-600 hover:bg-zinc-200/70"}`}>
                    {s.rotulo}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      ))}
    </nav>
  );

  return (
    <LojaCtx.Provider value={{ loja, email, db, recarrega: carrega }}>
      <div className="painel flex">
        {/* menu lateral (desktop) */}
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-zinc-200 bg-zinc-100 md:flex">
          <div className="flex items-center gap-2 px-5 py-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/catalogol-logo.svg" alt="Catalogol" className="h-7 w-auto" />
          </div>
          {nav}
          <div className="mt-auto space-y-1 border-t border-zinc-200 p-3 text-sm">
            {admin && <Link href="/admin" className="block rounded-lg px-3 py-2 text-zinc-600 hover:bg-zinc-200/70">Admin da plataforma</Link>}
            <button onClick={sair} className="block w-full rounded-lg px-3 py-2 text-left text-zinc-600 hover:bg-zinc-200/70">Sair</button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {/* barra superior */}
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-zinc-200 bg-zinc-900 px-4 py-2.5 text-white">
            <button className="md:hidden" aria-label="Menu" onClick={() => setAberto(true)}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <span className="font-semibold">{loja.nome}</span>
            {!loja.ativa && <span className="rounded bg-red-500 px-2 py-0.5 text-xs">Loja desativada</span>}
            <Link href={`/catalogo/${loja.slug}`} target="_blank" className="ml-auto rounded-lg bg-white/10 px-3 py-1.5 text-sm hover:bg-white/20">
              Ver loja ↗
            </Link>
          </header>

          {/* menu lateral (celular) */}
          {aberto && (
            <div className="fixed inset-0 z-40 md:hidden">
              <div className="absolute inset-0 bg-black/40" onClick={() => setAberto(false)} />
              <div className="absolute left-0 top-0 flex h-full w-64 flex-col bg-zinc-100 shadow-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <div className="px-5 py-4"><img src="/logo/catalogol-logo.svg" alt="Catalogol" className="h-7 w-auto" /></div>
                {nav}
                <div className="mt-auto space-y-1 border-t border-zinc-200 p-3 text-sm">
                  {admin && <Link href="/admin" className="block rounded-lg px-3 py-2 text-zinc-600">Admin da plataforma</Link>}
                  <button onClick={sair} className="block w-full rounded-lg px-3 py-2 text-left text-zinc-600">Sair</button>
                </div>
              </div>
            </div>
          )}

          <main className="mx-auto max-w-5xl p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </LojaCtx.Provider>
  );
}
