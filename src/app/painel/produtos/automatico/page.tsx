"use client";
import Link from "next/link";
import { useMsg } from "../../Aviso";
import { useCallback, useEffect, useState } from "react";
import { useLoja } from "../../LojaContext";
import { publicaAgora } from "@/lib/revalida";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../../ui";

type Estado = {
  sync_ativo: boolean;
  sync_url: string | null;
  sync_escopo: "esportivo" | "tudo";
  sync_baseline: boolean;
  sync_pagina: number;
  sync_ultimo: string | null;
  sync_resumo: string | null;
};

export default function AtualizacaoAutomatica() {
  const { loja, db } = useLoja();
  const [e, setE] = useState<Estado | null>(null);
  const [url, setUrl] = useState("");
  const [fila, setFila] = useState(0);
  const [msg, setMsg] = useMsg();
  const [ocupado, setOcupado] = useState(false);
  const [forn, setForn] = useState<{ nome: string; ultimo: string | null; proximo: string | null; auto: boolean } | null>(null);

  const carrega = useCallback(async () => {
    const { data, error } = await db.from("lojas").select("sync_ativo,sync_url,sync_escopo,sync_baseline,sync_pagina,sync_ultimo,sync_resumo").eq("id", loja.id).maybeSingle();
    if (error) setMsg(`Não consegui carregar: ${error.message}`);
    if (data) {
      setE(data as Estado);
      setUrl((u) => u || (data.sync_url ?? ""));
    }
    const { data: lf } = await db.from("lojas").select("fornecedor_id,forn_ultimo,forn_proximo,forn_auto").eq("id", loja.id).maybeSingle();
    if (lf?.fornecedor_id) {
      const { data: f } = await db.rpc("meu_fornecedor");
      setForn({ nome: (f as { nome: string }[] | null)?.[0]?.nome ?? "seu fornecedor", ultimo: lf.forn_ultimo ?? null, proximo: lf.forn_proximo ?? null, auto: lf.forn_auto !== false });
    } else setForn(null);
    const { count } = await db.from("sync_fila").select("album_id", { count: "exact", head: true }).eq("loja_id", loja.id);
    setFila(count ?? 0);
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function salva(proximo: Partial<Estado>) {
    if (!e) return;
    setOcupado(true);
    setMsg("");
    const novo = { ...e, ...proximo };
    const urlLimpa = (proximo.sync_url ?? url).trim();
    if (novo.sync_ativo) {
      if (!/^https?:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.yupoo\.com/i.test(urlLimpa)) {
        setOcupado(false);
        return setMsg("Cole o link do Yupoo do fornecedor (…yupoo.com).");
      }
    }
    // link novo = recomeça a leitura do catálogo (o que já existe lá não é puxado, só o que vier depois)
    const mudouLink = novo.sync_ativo && urlLimpa !== (e.sync_url ?? "");
    const { error } = await db
      .from("lojas")
      .update({
        sync_ativo: novo.sync_ativo,
        sync_url: novo.sync_ativo ? urlLimpa : e.sync_url,
        sync_escopo: novo.sync_escopo,
        ...(mudouLink || (novo.sync_ativo && !e.sync_ativo && !e.sync_baseline) ? { sync_baseline: false, sync_pagina: 1, sync_ciclo: 1 } : {}),
      })
      .eq("id", loja.id);
    setOcupado(false);
    if (error) return setMsg(error.message);
    setMsg(novo.sync_ativo ? "Atualização automática ligada." : "Atualização automática desligada. Nada muda sozinho na sua loja.");
    carrega();
  }

  async function agora() {
    setOcupado(true);
    setMsg("Checando o fornecedor... pode levar até 1 minuto.");
    const { data: s } = await db.auth.getSession();
    const r = await fetch("/api/sync/agora", { method: "POST", headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}` } });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    setMsg(r.ok ? `Pronto: ${d.resumo}` : (d.erro ?? "Não foi possível checar agora."));
    if (r.ok) publicaAgora();
    carrega();
  }

  if (!e) return <p className="text-sm text-zinc-500">{msg || "Carregando..."}</p>;
  const quando = e.sync_ultimo ? new Date(e.sync_ultimo).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : null;

  return (
    <div className="max-w-2xl space-y-4">
      <Titulo>Atualização automática</Titulo>

      {forn && (
        <section className={`${card} space-y-2 ${forn.auto ? "!border-emerald-200 !bg-emerald-50" : "!border-zinc-200 !bg-zinc-50"}`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className={`font-semibold ${forn.auto ? "text-emerald-900" : "text-zinc-800"}`}>{forn.auto ? "Estoque atualizado automaticamente" : "Atualização automática pausada"}</h2>
            <Selo cor={forn.auto ? "verde" : "cinza"}>{forn.auto ? "Ativo" : "Pausada"}</Selo>
          </div>
          <p className={`text-sm ${forn.auto ? "text-emerald-900/90" : "text-zinc-600"}`}>
            {forn.auto
              ? <>Sua loja está conectada ao catálogo da <b>{forn.nome}</b>. O estoque por tamanho e os produtos novos já são atualizados sozinhos, sem você precisar fazer nada. Camisa esgotada sai da vitrine e volta quando o fornecedor repõe.</>
              : <>Sua loja está conectada ao catálogo da <b>{forn.nome}</b>, mas a atualização automática está desligada: nada muda na sua loja sozinho. Para atualizar, use “Forçar atualização agora” na aba Fornecedor.</>}
          </p>
          <p className={`text-xs ${forn.auto ? "text-emerald-900/70" : "text-zinc-500"}`}>
            Última atualização: {forn.ultimo ? new Date(forn.ultimo).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "ainda não rodou"}
            {forn.auto && forn.proximo ? `. Próxima: ${new Date(forn.proximo).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}` : ""}.{" "}
            <Link href="/painel/fornecedor" className="font-semibold underline">{forn.auto ? "Ver ou ajustar na aba Fornecedor" : "Ligar ou ajustar na aba Fornecedor"}</Link>
          </p>
        </section>
      )}

      {!forn && (<>
      <section className={`${card} space-y-4`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Acompanhar o catálogo do fornecedor</h2>
            <p className="mt-1 text-sm text-zinc-600">
              <b>Ligada:</b> toda camisa nova que o fornecedor colocar entra sozinha na sua loja (com o preço que você já usa na categoria), e o que ele tirar sai da sua loja.
              <br />
              <b>Desligada:</b> nada muda sozinho. Só muda o que você importar ou editar.
            </p>
          </div>
          <button
            role="switch"
            aria-checked={e.sync_ativo}
            disabled={ocupado}
            onClick={() => salva({ sync_ativo: !e.sync_ativo })}
            className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition ${e.sync_ativo ? "bg-emerald-600" : "bg-zinc-300"}`}
          >
            <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${e.sync_ativo ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>

        <label className="block text-sm font-medium">
          Link do Yupoo do fornecedor
          <input value={url} onChange={(ev) => setUrl(ev.target.value)} placeholder="https://fornecedor.x.yupoo.com/albums" className={`${campo} mt-1`} />
        </label>

        <fieldset className="space-y-2 text-sm">
          <legend className="font-medium">O que acompanhar?</legend>
          {([
            ["esportivo", "Só artigos esportivos", "Camisas, kits, retrô e agasalhos. Não traz shorts casuais, camisetas e afins."],
            ["tudo", "Exatamente tudo", "Todo o catálogo do fornecedor, sem filtro."],
          ] as const).map(([v, t, d]) => (
            <label key={v} className="flex cursor-pointer items-start gap-2">
              <input type="radio" name="escopo" className="mt-1" checked={e.sync_escopo === v} onChange={() => setE({ ...e, sync_escopo: v })} />
              <span>
                <b>{t}</b> <span className="text-zinc-500">{d}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap items-center gap-2">
          <button disabled={ocupado} onClick={() => salva({})} className={btnPreto}>Salvar</button>
          {e.sync_ativo && <button disabled={ocupado} onClick={agora} className={btn}>Atualizar agora</button>}
        </div>
        {msg && <p className="text-sm text-zinc-700">{msg}</p>}
      </section>

      <section className={`${card} space-y-2 text-sm`}>
        <h2 className="font-semibold">Situação</h2>
        <p>
          {e.sync_ativo ? <Selo cor="verde">Ligada</Selo> : <Selo cor="cinza">Desligada</Selo>}
        </p>
        {e.sync_ativo && !e.sync_baseline && (
          <p className="text-zinc-600">Fazendo a primeira leitura do catálogo do fornecedor (página {Math.max(1, e.sync_pagina)}). Isso só mapeia o que já existe, sem puxar nada. Depois dela, só entra o que for novidade.</p>
        )}
        {e.sync_ativo && e.sync_baseline && <p className="text-zinc-600">Aguardando na fila para importar: <b>{fila}</b> produto(s).</p>}
        {quando && <p className="text-zinc-600">Última checagem: {quando}{e.sync_resumo ? `. ${e.sync_resumo}` : ""}</p>}
        {!quando && e.sync_ativo && <p className="text-zinc-600">Ainda não houve nenhuma checagem. Toque em “Atualizar agora” para começar.</p>}
        <p className="text-xs text-zinc-500">Produtos que saírem do fornecedor ficam escondidos (não são apagados) e voltam sozinhos se o fornecedor recolocar.</p>
      </section>
      </>)}
    </div>
  );
}
