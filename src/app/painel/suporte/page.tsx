"use client";
import { useCallback, useEffect, useState } from "react";
import { enviaImagem } from "@/lib/imagem";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";
import Conversa, { avisaPorEmail, hora } from "./Conversa";
import { MOTIVOS, SELO_STATUS, type Chamado } from "./dados";

export default function Suporte() {
  const { loja, db } = useLoja();
  const [lista, setLista] = useState<Chamado[]>([]);
  const [aberto, setAberto] = useState<string | null>(null);
  const [novo, setNovo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [texto, setTexto] = useState("");
  const [anexos, setAnexos] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [, setMsg] = useMsg();

  const carrega = useCallback(async () => {
    const { data } = await db.from("chamados").select("id,numero,motivo,status,atualizado_em").eq("loja_id", loja.id).order("atualizado_em", { ascending: false });
    setLista((data as unknown as Chamado[]) ?? []);
  }, [db, loja.id]);
  useEffect(() => {
    carrega();
  }, [carrega]);

  async function anexa(files: File[]) {
    if (!files?.length) return;
    try {
      const { data: s } = await db.auth.getSession();
      setMsg("Enviando imagem...");
      const urls = await Promise.all([...files].slice(0, 4).map((f) => enviaImagem("suporte", f, s.session!.access_token, 1600)));
      setAnexos((a) => [...a, ...urls].slice(0, 4));
      setMsg("");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falha ao enviar a imagem.");
    }
  }

  async function cria(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    const { data: c, error } = await db.from("chamados").insert({ loja_id: loja.id, motivo }).select("id").single();
    if (error || !c) {
      setSalvando(false);
      return setMsg(error?.message ?? "Não consegui abrir o chamado.");
    }
    const { data: nova, error: e2 } = await db.from("chamado_mensagens").insert({ chamado_id: c.id, autor: "lojista", texto: texto.trim(), anexos }).select("id").single();
    setSalvando(false);
    if (e2) return setMsg(e2.message);
    const { data: ses } = await db.auth.getSession();
    if (nova && ses.session) avisaPorEmail(ses.session.access_token, nova.id);
    setMsg("Chamado aberto! Nossa equipe vai responder por aqui.");
    setNovo(false);
    setMotivo("");
    setTexto("");
    setAnexos([]);
    await carrega();
    setAberto(c.id);
  }

  async function resolve(c: Chamado) {
    const { error } = await db.from("chamados").update({ status: "resolvido" }).eq("id", c.id);
    if (error) return setMsg(error.message);
    setMsg("Chamado marcado como resolvido.");
    carrega();
  }

  const atual = lista.find((c) => c.id === aberto);

  if (atual)
    return (
      <div>
        <Titulo
          sub={`Chamado #${atual.numero} · ${hora(atual.atualizado_em)}`}
          acoes={
            <>
              <button className={btn} onClick={() => setAberto(null)}>← Voltar</button>
              {atual.status !== "resolvido" && <button className={btn} onClick={() => resolve(atual)}>Marcar como resolvido</button>}
            </>
          }
        >
          {atual.motivo}
        </Titulo>
        <div className="mb-3"><Selo cor={SELO_STATUS[atual.status].cor}>{SELO_STATUS[atual.status].rotulo}</Selo></div>
        <Conversa db={db} chamadoId={atual.id} souEquipe={false} resolvido={atual.status === "resolvido"} aoMudar={carrega} />
      </div>
    );

  return (
    <div>
      <Titulo sub="Fale com a nossa equipe e resolva qualquer problema por aqui." acoes={!novo && <button className={btnPreto} onClick={() => setNovo(true)}>+ Abrir atendimento</button>}>
        Suporte
      </Titulo>

      {novo && (
        <form onSubmit={cria} className={`${card} mb-6 space-y-4`}>
          <p className="text-sm text-zinc-600">Selecione o motivo e descreva seu problema. Se tiver imagens, adicione para ajudar na solução.</p>
          <div>
            <label className="mb-1 block text-sm font-semibold">Motivo do contato</label>
            <select required value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo}>
              <option value="">Selecione o motivo</option>
              {MOTIVOS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold">Descreva seu problema</label>
            <textarea required rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} className={campo} placeholder="Conte o que aconteceu..." />
          </div>
          <div>
            <label className="block cursor-pointer rounded-2xl border border-dashed border-zinc-300 p-5 text-center text-sm">
              <span className="font-semibold text-[#0a5cff]">Inserir imagens</span>
              <span className="mt-1 block text-xs text-zinc-500">PNG, JPEG ou WebP, até 4 imagens.</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { const escolhidas = Array.from(e.target.files ?? []); e.target.value = ""; anexa(escolhidas); }} />
            </label>
            {anexos.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {anexos.map((u) => (
                  <button type="button" key={u} onClick={() => setAnexos((a) => a.filter((x) => x !== u))} title="Remover" className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-zinc-900 text-[11px] text-white">×</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button disabled={salvando || !motivo || !texto.trim()} className={btnPreto}>{salvando ? "Criando..." : "Criar chamado"}</button>
            <button type="button" className={btn} onClick={() => setNovo(false)}>Cancelar</button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {lista.map((c) => (
          <button key={c.id} onClick={() => setAberto(c.id)} className={`${card} flex w-full items-center justify-between gap-3 text-left transition hover:border-zinc-300`}>
            <div className="min-w-0">
              <p className="truncate font-bold">{c.motivo}</p>
              <p className="text-xs text-zinc-500">#{c.numero} · atualizado em {hora(c.atualizado_em)}</p>
            </div>
            <Selo cor={SELO_STATUS[c.status].cor}>{SELO_STATUS[c.status].rotulo}</Selo>
          </button>
        ))}
        {lista.length === 0 && !novo && <p className={`${card} text-center text-sm text-zinc-500`}>Você ainda não abriu nenhum atendimento.</p>}
      </div>
    </div>
  );
}
