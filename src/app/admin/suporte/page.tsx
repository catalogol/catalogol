"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { AvisoProvider, useMsg } from "../../painel/Aviso";
import { btn, btnPreto, card, Selo } from "../../painel/ui";
import FichaLoja from "./FichaLoja";
import Conversa, { hora } from "../../painel/suporte/Conversa";
import { SELO_STATUS, type Chamado } from "../../painel/suporte/dados";

type Linha = Chamado & { loja_id: string; lojas: { nome: string; slug: string; whatsapp: string | null } | null };

export default function AdminSuporte() {
  return (
    <AvisoProvider>
      <Interno />
    </AvisoProvider>
  );
}

function Interno() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [lista, setLista] = useState<Linha[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"pendentes" | "todos">("pendentes");
  const [, setMsg] = useMsg();

  const carrega = useCallback(async () => {
    const { data: s } = await db.auth.getSession();
    if (!s.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const { data } = await db.from("chamados").select("id,loja_id,numero,motivo,status,atualizado_em,lojas(nome,slug,whatsapp)").order("atualizado_em", { ascending: false });
    setLista((data as unknown as Linha[]) ?? []);
    setEstado("ok");
  }, [db, router]);
  useEffect(() => {
    carrega();
    const t = setInterval(carrega, 15000);
    return () => clearInterval(t);
  }, [carrega]);

  async function muda(c: Linha, status: Chamado["status"]) {
    const { error } = await db.from("chamados").update({ status }).eq("id", c.id);
    setMsg(error ? error.message : status === "resolvido" ? "Chamado resolvido." : "Chamado reaberto.");
    carrega();
  }

  const atual = lista.find((c) => c.id === aberto);
  const pendentes = lista.filter((c) => c.status === "aguardando_equipe").length;
  const visiveis = filtro === "pendentes" ? lista.filter((c) => c.status !== "resolvido") : lista;

  const casca = (children: React.ReactNode) => (
    <div className="painel">
      <header className="sticky top-0 z-30 border-b border-zinc-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-[18px] w-auto" />
          <span className="rounded-full bg-zinc-900 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">Admin</span>
          <nav className="sem-barra -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 text-sm font-semibold [&_a]:shrink-0 [&_a]:whitespace-nowrap sm:mx-0 sm:ml-auto sm:w-auto sm:flex-wrap sm:justify-end sm:overflow-visible sm:px-0">
            <Link href="/admin" className={btn}>Lojas</Link>
            <Link href="/admin/parceiros" className={btn}>Parceiros</Link>
            <Link href="/admin/escudos" className={btn}>Escudos</Link>
          </nav>
        </div>
      </header>
      <main className="p-entra mx-auto max-w-4xl p-4 sm:p-8">{children}</main>
    </div>
  );

  if (estado === "carregando") return <div className="painel grid place-items-center" />;
  if (estado === "negado") return casca(<div className={card}><h1 className="text-xl font-extrabold">Acesso restrito</h1></div>);

  if (atual)
    return casca(
      <div>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">{atual.motivo}</h1>
            <p className="mt-1 text-sm text-zinc-500">
              #{atual.numero} · {atual.lojas?.nome ?? "Loja"} · {hora(atual.atualizado_em)}
              {atual.lojas?.whatsapp && <> · <a className="font-semibold text-[#0a5cff]" href={`https://wa.me/55${atual.lojas.whatsapp.replace(/\D/g, "").replace(/^55/, "")}`} target="_blank" rel="noopener noreferrer">WhatsApp</a></>}
            </p>
            <div className="mt-2"><Selo cor={SELO_STATUS[atual.status].cor}>{SELO_STATUS[atual.status].rotulo}</Selo></div>
          </div>
          <div className="flex gap-2">
            <button className={btn} onClick={() => setAberto(null)}>← Voltar</button>
            {atual.status === "resolvido" ? <button className={btn} onClick={() => muda(atual, "aguardando_equipe")}>Reabrir</button> : <button className={btnPreto} onClick={() => muda(atual, "resolvido")}>Marcar como resolvido</button>}
          </div>
        </div>
        <FichaLoja db={db} lojaId={atual.loja_id} />
        <Conversa db={db} chamadoId={atual.id} souEquipe resolvido={atual.status === "resolvido"} aoMudar={carrega} />
      </div>,
    );

  return casca(
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">Suporte</h1>
          <p className="mt-1 text-sm text-zinc-500">{pendentes} aguardando resposta da equipe.</p>
        </div>
        <div className="flex gap-2">
          <button className={filtro === "pendentes" ? btnPreto : btn} onClick={() => setFiltro("pendentes")}>Em aberto</button>
          <button className={filtro === "todos" ? btnPreto : btn} onClick={() => setFiltro("todos")}>Todos</button>
        </div>
      </div>
      <div className="space-y-3">
        {visiveis.map((c) => (
          <button key={c.id} onClick={() => setAberto(c.id)} className={`${card} flex w-full items-center justify-between gap-3 text-left transition hover:border-zinc-300`}>
            <div className="min-w-0">
              <p className="truncate font-bold">{c.lojas?.nome ?? "Loja"} · {c.motivo}</p>
              <p className="text-xs text-zinc-500">#{c.numero} · atualizado em {hora(c.atualizado_em)}</p>
            </div>
            <Selo cor={c.status === "aguardando_equipe" ? "vermelho" : SELO_STATUS[c.status].cor}>{c.status === "aguardando_equipe" ? "Responder" : SELO_STATUS[c.status].rotulo}</Selo>
          </button>
        ))}
        {visiveis.length === 0 && <p className={`${card} text-center text-sm text-zinc-500`}>Nenhum chamado por aqui.</p>}
      </div>
    </>,
  );
}
