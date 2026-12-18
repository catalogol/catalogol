"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { enviaImagem } from "@/lib/imagem";
import { useMsg } from "../../painel/Aviso";
import { avisaPorEmail } from "../../painel/suporte/Conversa";
import { SELO_STATUS, type Chamado } from "../../painel/suporte/dados";
import { btn, Selo } from "../../painel/ui";
import FichaLoja from "./FichaLoja";
import type { supabaseBrowser } from "@/lib/supabase/browser";

type Db = ReturnType<typeof supabaseBrowser>;
export type Conversa = Chamado & { loja_id: string; loja_nome: string; loja_slug: string; logo_url: string | null; atendente_nome: string | null; ultima_texto: string | null; ultima_autor: string | null; ultima_anexos: number };
export type Eu = { papel: "admin" | "atendente"; nome: string };
type Msg = { id: string; autor: "lojista" | "equipe" | "nota"; texto: string; anexos: string[]; criado_em: string; atendente_nome: string | null };
type Resposta = { id: string; titulo: string; texto: string };

const horaCurta = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
function rotuloDia(iso: string) {
  const d = new Date(iso), hoje = new Date();
  const dia = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((dia(hoje) - dia(d)) / 86400000);
  if (diff === 0) return "Hoje";
  if (diff === 1) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: d.getFullYear() === hoje.getFullYear() ? undefined : "numeric" });
}

export function Avatar({ nome, logo, tam = 40 }: { nome: string; logo?: string | null; tam?: number }) {
  const cores = ["#0A5CFF", "#7C3AED", "#059669", "#D97706", "#DB2777", "#0891B2"];
  const cor = cores[[...nome].reduce((t, c) => t + c.charCodeAt(0), 0) % cores.length];
  if (logo) return /* eslint-disable-next-line @next/next/no-img-element */ <img src={logo} alt="" style={{ width: tam, height: tam }} className="shrink-0 rounded-full border border-zinc-200 bg-white object-cover" />;
  return <span style={{ width: tam, height: tam, background: cor, fontSize: tam * 0.4 }} className="grid shrink-0 place-items-center rounded-full font-extrabold text-white">{nome.trim().charAt(0).toUpperCase() || "?"}</span>;
}

/** Conversa de um chamado do ponto de vista da equipe: bolhas por dia, notas internas, respostas rápidas e atribuição. */
export default function ChatEquipe({ db, c, eu, aoMudar, aoVoltar }: { db: Db; c: Conversa; eu: Eu; aoMudar: () => void; aoVoltar: () => void }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [nota, setNota] = useState(false);
  const [anexos, setAnexos] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [respostas, setRespostas] = useState<Resposta[]>([]);
  const [menu, setMenu] = useState(false);
  const [, setMsg] = useMsg();
  const fim = useRef<HTMLDivElement>(null);
  const lojaNome = c.loja_nome;

  const carrega = useCallback(async () => {
    const { data } = await db.from("chamado_mensagens").select("id,autor,texto,anexos,criado_em,atendente_nome").eq("chamado_id", c.id).order("criado_em");
    setMsgs((data as unknown as Msg[]) ?? []);
  }, [db, c.id]);
  useEffect(() => {
    // setState só depois do await: evita render em cascata ao trocar de conversa.
    Promise.resolve().then(carrega);
    const t = setInterval(carrega, 6000);
    return () => clearInterval(t);
  }, [carrega]);
  const carregaRespostas = useCallback(async () => {
    const { data } = await db.from("respostas_rapidas").select("id,titulo,texto").order("titulo");
    setRespostas((data as Resposta[]) ?? []);
  }, [db]);
  useEffect(() => { Promise.resolve().then(carregaRespostas); }, [carregaRespostas]);
  useEffect(() => { fim.current?.scrollIntoView({ block: "end" }); }, [msgs.length, c.id]);

  const grupos = useMemo(() => {
    const out: { dia: string; itens: Msg[] }[] = [];
    for (const m of msgs) {
      const d = rotuloDia(m.criado_em);
      const ult = out[out.length - 1];
      if (ult && ult.dia === d) ult.itens.push(m); else out.push({ dia: d, itens: [m] });
    }
    return out;
  }, [msgs]);

  async function anexa(files: File[]) {
    if (!files.length) return;
    try {
      const { data: s } = await db.auth.getSession();
      setMsg("Enviando imagem...");
      const urls = await Promise.all(files.slice(0, 4).map((f) => enviaImagem("suporte", f, s.session!.access_token, 1600)));
      setAnexos((a) => [...a, ...urls].slice(0, 4));
      setMsg("");
    } catch (e) { setMsg(e instanceof Error ? e.message : "Falha ao enviar a imagem."); }
  }
  async function envia() {
    if (enviando || (!texto.trim() && anexos.length === 0)) return;
    setEnviando(true);
    const { data: nova, error } = await db.from("chamado_mensagens").insert({ chamado_id: c.id, autor: nota ? "nota" : "equipe", texto: texto.trim(), anexos, atendente_nome: eu.nome }).select("id").single();
    setEnviando(false);
    if (error) return setMsg(error.message);
    if (!nota && nova) { const { data: s } = await db.auth.getSession(); if (s.session) avisaPorEmail(s.session.access_token, nova.id); }
    setTexto(""); setAnexos([]);
    await carrega();
    aoMudar();
  }
  async function status(novo: Chamado["status"]) {
    const { error } = await db.from("chamados").update({ status: novo }).eq("id", c.id);
    setMsg(error ? error.message : novo === "resolvido" ? "Conversa resolvida." : "Conversa reaberta.");
    aoMudar();
  }
  async function assumir() {
    const { data: s } = await db.auth.getSession();
    const { error } = await db.from("chamados").update({ atendente_id: s.session?.user.id, atendente_nome: eu.nome }).eq("id", c.id);
    setMsg(error ? error.message : "Você assumiu essa conversa.");
    aoMudar();
  }
  async function salvaResposta() {
    if (!texto.trim()) return setMsg("Escreva a mensagem primeiro, depois salve como resposta rápida.");
    const titulo = prompt("Nome curto para essa resposta rápida (ex.: Como importar do Yupoo):");
    if (!titulo?.trim()) return;
    const { error } = await db.from("respostas_rapidas").insert({ titulo: titulo.trim(), texto: texto.trim() });
    setMsg(error ? error.message : "Resposta rápida salva.");
    carregaRespostas();
  }
  async function apagaResposta(r: Resposta) {
    if (!confirm(`Apagar a resposta rápida "${r.titulo}"?`)) return;
    await db.from("respostas_rapidas").delete().eq("id", r.id);
    carregaRespostas();
  }
  const usa = (r: Resposta) => { setTexto((t) => (t ? `${t}\n` : "") + r.texto.replaceAll("{loja}", lojaNome)); setMenu(false); setNota(false); };
  const resolvido = c.status === "resolvido";
  const whats = "";

  return (
    <div className="flex h-full min-h-0 flex-col bg-zinc-50">
      <div className="flex items-center gap-3 border-b border-zinc-200 bg-white px-3 py-2.5 sm:px-4">
        <button onClick={aoVoltar} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-600 hover:bg-zinc-100 md:hidden" aria-label="Voltar">←</button>
        <Avatar nome={lojaNome} logo={c.logo_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold leading-tight">{lojaNome}</p>
          <p className="truncate text-xs text-zinc-500">#{c.numero} · {c.motivo}{c.atendente_nome ? ` · com ${c.atendente_nome}` : ""}</p>
        </div>
        <div className="hidden sm:block"><Selo cor={SELO_STATUS[c.status].cor}>{SELO_STATUS[c.status].rotulo}</Selo></div>
        <div className="flex shrink-0 items-center gap-1.5">
          {!c.atendente_nome || c.atendente_nome !== eu.nome ? <button className={btn + " !px-3 !py-1.5 !text-xs"} onClick={assumir}>Assumir</button> : null}
          {resolvido ? <button className={btn + " !px-3 !py-1.5 !text-xs"} onClick={() => status("aguardando_equipe")}>Reabrir</button> : <button className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700" onClick={() => status("resolvido")}>Resolver</button>}
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-6">
        <FichaLoja db={db} lojaId={c.loja_id} fechada />
        {grupos.map((g) => (
          <div key={g.dia} className="space-y-2">
            <div className="flex justify-center"><span className="rounded-full bg-zinc-200/80 px-3 py-0.5 text-[11px] font-semibold text-zinc-600">{g.dia}</span></div>
            {g.itens.map((m) => {
              const equipe = m.autor === "equipe", ehNota = m.autor === "nota";
              return (
                <div key={m.id} className={`flex ${equipe || ehNota ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm shadow-sm ${ehNota ? "border border-amber-200 bg-amber-50 text-amber-950" : equipe ? "p-btn-primario" : "border border-zinc-200 bg-white text-zinc-800"}`}>
                    {(equipe || ehNota) && <p className={`mb-0.5 text-[11px] font-bold ${ehNota ? "text-amber-700" : "text-white/75"}`}>{ehNota ? "🔒 Nota interna · " : ""}{m.atendente_nome ?? "Equipe"}</p>}
                    {m.texto && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.texto}</p>}
                    {m.anexos?.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {m.anexos.map((u) => (<a key={u} href={u} target="_blank" rel="noopener noreferrer">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt="Anexo" className="h-28 w-28 rounded-lg object-cover" /></a>))}
                      </div>
                    )}
                    <p className={`mt-0.5 text-right text-[10px] ${equipe ? "text-white/60" : ehNota ? "text-amber-700/70" : "text-zinc-400"}`}>{horaCurta(m.criado_em)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
        <div ref={fim} />
      </div>

      <div className="border-t border-zinc-200 bg-white p-2.5 sm:p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold">
          <button onClick={() => setNota(false)} className={`rounded-full px-3 py-1 ${!nota ? "bg-[#0A5CFF] text-white" : "bg-zinc-100 text-zinc-600"}`}>Responder ao lojista</button>
          <button onClick={() => setNota(true)} className={`rounded-full px-3 py-1 ${nota ? "bg-amber-500 text-white" : "bg-zinc-100 text-zinc-600"}`}>🔒 Nota interna</button>
          <div className="relative ml-auto">
            <button onClick={() => setMenu((v) => !v)} className="rounded-full bg-zinc-100 px-3 py-1 text-zinc-700 hover:bg-zinc-200">⚡ Respostas rápidas</button>
            {menu && (
              <div className="absolute bottom-9 right-0 z-20 max-h-72 w-72 overflow-y-auto rounded-xl border border-zinc-200 bg-white p-1 shadow-xl">
                {respostas.length === 0 && <p className="p-3 text-xs font-normal text-zinc-500">Nenhuma ainda. Escreva uma mensagem e clique em “Salvar como resposta rápida”. Use {"{loja}"} para o nome da loja.</p>}
                {respostas.map((r) => (
                  <div key={r.id} className="group flex items-start gap-1 rounded-lg hover:bg-zinc-50">
                    <button onClick={() => usa(r)} className="min-w-0 flex-1 px-2.5 py-2 text-left"><span className="block truncate text-[13px] font-bold">{r.titulo}</span><span className="line-clamp-2 text-[11px] font-normal text-zinc-500">{r.texto}</span></button>
                    <button onClick={() => apagaResposta(r)} className="px-2 py-2 text-zinc-300 hover:text-red-600" title="Apagar">×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {anexos.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {anexos.map((u) => (<button type="button" key={u} onClick={() => setAnexos((a) => a.filter((x) => x !== u))} title="Remover" className="relative">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt="" className="h-14 w-14 rounded-lg object-cover" /><span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[11px] text-white">×</span></button>))}
          </div>
        )}
        <div className={`flex items-end gap-2 rounded-2xl border p-1.5 ${nota ? "border-amber-300 bg-amber-50" : "border-zinc-300 bg-white"}`}>
          <label className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full text-lg text-zinc-500 hover:bg-zinc-100" title="Anexar imagem">📎
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; anexa(f); }} />
          </label>
          <textarea value={texto} rows={1} onChange={(e) => { setTexto(e.target.value); e.currentTarget.style.height = "auto"; e.currentTarget.style.height = Math.min(e.currentTarget.scrollHeight, 140) + "px"; }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); envia(); } }}
            placeholder={nota ? "Nota interna (só a equipe vê)…" : resolvido ? "Conversa resolvida. Escreva para reabrir…" : "Escreva uma mensagem… (Enter envia, Shift+Enter quebra linha)"}
            className="max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2 py-2 text-sm outline-none" />
          <button onClick={salvaResposta} className="hidden h-9 shrink-0 rounded-full px-2 text-[11px] font-semibold text-zinc-500 hover:bg-zinc-100 sm:block" title="Salvar o texto como resposta rápida">Salvar resposta</button>
          <button onClick={envia} disabled={enviando || (!texto.trim() && anexos.length === 0)} className={`grid h-9 shrink-0 place-items-center rounded-full px-4 text-sm font-bold text-white disabled:opacity-40 ${nota ? "bg-amber-500" : "bg-[#0A5CFF]"}`}>{enviando ? "…" : nota ? "Anotar" : "Enviar"}</button>
        </div>
        {whats}
      </div>
    </div>
  );
}
