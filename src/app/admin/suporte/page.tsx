"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AvisoProvider } from "../../painel/Aviso";
import { btn } from "../../painel/ui";
import { SELO_STATUS } from "../../painel/suporte/dados";
import Atendentes from "./Atendentes";
import ChatEquipe, { Avatar, type Conversa, type Eu } from "./ChatEquipe";

export default function AdminSuporte() {
  return (
    <AvisoProvider>
      <Interno />
    </AvisoProvider>
  );
}

type Filtro = "abertas" | "aguardando_lojista" | "resolvido" | "todas";
const FILTROS: { id: Filtro; rotulo: string }[] = [
  { id: "abertas", rotulo: "Precisa responder" },
  { id: "aguardando_lojista", rotulo: "Aguardando lojista" },
  { id: "resolvido", rotulo: "Resolvidas" },
  { id: "todas", rotulo: "Todas" },
];

function quando(iso: string) {
  const d = new Date(iso), h = new Date();
  const mesmoDia = d.toDateString() === h.toDateString();
  if (mesmoDia) return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const ontem = new Date(h.getTime() - 86400000);
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function Interno() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [eu, setEu] = useState<Eu | null>(null);
  const [lista, setLista] = useState<Conversa[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("abertas");
  const [busca, setBusca] = useState("");
  const [equipe, setEquipe] = useState(false);

  const carrega = useCallback(async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return router.replace("/entrar");
    const { data: quem } = await db.rpc("minha_equipe");
    if (!quem) return setEstado("negado");
    setEu(quem as Eu);
    const { data } = await db.rpc("suporte_inbox");
    setLista((data as Conversa[]) ?? []);
    setEstado("ok");
  }, [db, router]);
  useEffect(() => {
    Promise.resolve().then(carrega);
    const t = setInterval(carrega, 10000);
    return () => clearInterval(t);
  }, [carrega]);

  const pendentes = lista.filter((c) => c.status === "aguardando_equipe").length;
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return lista.filter((c) => {
      if (filtro === "abertas" && c.status !== "aguardando_equipe") return false;
      if (filtro === "aguardando_lojista" && c.status !== "aguardando_lojista") return false;
      if (filtro === "resolvido" && c.status !== "resolvido") return false;
      if (q && !`${c.loja_nome} ${c.motivo} ${c.numero} ${c.ultima_texto ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [lista, filtro, busca]);
  const atual = lista.find((c) => c.id === aberto) ?? null;

  if (estado === "carregando") return <div className="painel grid place-items-center" />;
  if (estado === "negado" || !eu) return <div className="painel grid min-h-screen place-items-center p-6"><div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center"><h1 className="text-xl font-extrabold">Acesso restrito</h1><p className="mt-1 text-sm text-zinc-500">Esta área é só da equipe de suporte.</p></div></div>;

  const admin = eu.papel === "admin";
  return (
    <div className="painel flex h-[100dvh] flex-col">
      <header className="z-30 shrink-0 border-b border-zinc-200/70 bg-white">
        <div className="flex items-center gap-x-3 px-3 py-2.5 sm:px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="hidden h-[18px] w-auto sm:block" />
          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Suporte</span>
          <span className="hidden text-xs text-zinc-500 sm:block">{eu.nome}</span>
          <nav className="sem-barra ml-auto flex gap-2 text-sm font-semibold [&_a]:whitespace-nowrap">
            {admin && <button className={btn} onClick={() => setEquipe((v) => !v)}>👥 Atendentes</button>}
            {admin && <Link href="/admin" className={btn}>Lojas</Link>}
            {admin && <Link href="/admin/parceiros" className={`${btn} hidden sm:block`}>Parceiros</Link>}
            {!admin && <button className={btn} onClick={async () => { await db.auth.signOut(); router.replace("/entrar"); }}>Sair</button>}
          </nav>
        </div>
      </header>
      {equipe && admin && <div className="shrink-0 overflow-y-auto px-3"><Atendentes db={db} aoFechar={() => setEquipe(false)} /></div>}

      <div className="flex min-h-0 flex-1">
        <aside className={`${atual ? "hidden md:flex" : "flex"} w-full min-h-0 shrink-0 flex-col border-r border-zinc-200 bg-white md:w-[360px]`}>
          <div className="space-y-2 border-b border-zinc-100 p-3">
            <div className="flex items-baseline justify-between"><h1 className="text-lg font-extrabold">Conversas</h1><span className="text-xs text-zinc-500">{pendentes} para responder</span></div>
            <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar loja, assunto ou mensagem…" className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm outline-none focus:border-zinc-400" />
            <div className="sem-barra -mx-1 flex gap-1.5 overflow-x-auto px-1 text-xs font-semibold">
              {FILTROS.map((f) => (
                <button key={f.id} onClick={() => setFiltro(f.id)} className={`shrink-0 rounded-full px-3 py-1 ${filtro === f.id ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"}`}>{f.rotulo}</button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {visiveis.map((c) => {
              const precisa = c.status === "aguardando_equipe";
              const previa = c.ultima_texto || (c.ultima_anexos > 0 ? "📷 Imagem" : "");
              return (
                <button key={c.id} onClick={() => setAberto(c.id)} className={`flex w-full items-center gap-3 border-b border-zinc-100 px-3 py-3 text-left transition hover:bg-zinc-50 ${aberto === c.id ? "bg-blue-50/70" : ""}`}>
                  <Avatar nome={c.loja_nome} logo={c.logo_url} tam={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2"><p className={`truncate text-[14px] ${precisa ? "font-extrabold" : "font-bold"}`}>{c.loja_nome}</p><span className={`shrink-0 text-[11px] ${precisa ? "font-bold text-[#0A5CFF]" : "text-zinc-400"}`}>{quando(c.atualizado_em)}</span></div>
                    <p className="truncate text-xs text-zinc-500">#{c.numero} · {c.motivo}</p>
                    <div className="flex items-center justify-between gap-2">
                      <p className={`truncate text-[13px] ${precisa ? "font-semibold text-zinc-800" : "text-zinc-500"}`}>{c.ultima_autor === "equipe" ? "Você: " : ""}{previa}</p>
                      {precisa ? <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0A5CFF]" title="Precisa responder" /> : <span className="shrink-0 text-[10px] font-semibold text-zinc-400">{SELO_STATUS[c.status].rotulo}</span>}
                    </div>
                  </div>
                </button>
              );
            })}
            {visiveis.length === 0 && <p className="p-8 text-center text-sm text-zinc-500">{filtro === "abertas" ? "Tudo respondido por aqui. 🎉" : "Nenhuma conversa nesse filtro."}</p>}
          </div>
        </aside>
        <section className={`${atual ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-1 flex-col`}>
          {atual ? <ChatEquipe key={atual.id} db={db} c={atual} eu={eu} aoMudar={carrega} aoVoltar={() => setAberto(null)} /> : (
            <div className="grid h-full place-items-center bg-zinc-50 p-6 text-center text-zinc-500"><div><p className="text-4xl">💬</p><p className="mt-2 text-sm font-semibold">Escolha uma conversa para atender</p></div></div>
          )}
        </section>
      </div>
    </div>
  );
}
