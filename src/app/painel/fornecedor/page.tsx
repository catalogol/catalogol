"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";

type Estado = { fornecedor_id: string | null; forn_intervalo: number; forn_margem: number; forn_ultimo: string | null; forn_proximo: string | null; forn_resumo: string | null; forn_auto: boolean; forn_preco_modo: "margem" | "manual" };
const quando = (iso: string | null) => (iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "ainda não rodou");

export default function Fornecedor() {
  const { loja, db } = useLoja();
  const [, setMsg] = useMsg();
  const [e, setE] = useState<Estado | null>(null);
  const [margem, setMargem] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [forn, setForn] = useState<{ nome: string; logo_url: string | null } | null>(null);

  const carrega = useCallback(async () => {
    const { data } = await db.from("lojas").select("fornecedor_id,forn_intervalo,forn_margem,forn_ultimo,forn_proximo,forn_resumo,forn_auto,forn_preco_modo").eq("id", loja.id).single();
    const { data: f } = await db.rpc("meu_fornecedor");
    setForn((f as { nome: string; logo_url: string | null }[] | null)?.[0] ?? null);
    if (data) { setE(data as Estado); setMargem(String(data.forn_margem ?? 20).replace(".", ",")); }
  }, [db, loja.id]);
  useEffect(() => { void carrega(); }, [carrega]);

  async function token() { return (await db.auth.getSession()).data.session?.access_token ?? ""; }

  async function agora() {
    setOcupado(true);
    const r = await fetch("/api/fornecedor/agora", { method: "POST", headers: { Authorization: `Bearer ${await token()}` } });
    const j = await r.json().catch(() => ({}));
    setOcupado(false);
    setMsg(r.ok ? `Catálogo atualizado: ${j.resumo}.` : j.erro ?? "Falha ao atualizar.");
    await carrega();
  }
  async function salva(campoNome: "forn_intervalo" | "forn_margem" | "forn_preco_modo" | "forn_auto", valor: number | string | boolean) {
    const { error } = await db.from("lojas").update({ [campoNome]: valor }).eq("id", loja.id);
    setMsg(error ? "Não consegui salvar." : "Salvo.");
    await carrega();
  }

  if (!e) return <p className="text-sm text-zinc-500">Carregando…</p>;
  return (
    <div className="space-y-5">
      <Titulo sub="Receba o catálogo e o estoque do seu fornecedor direto na loja, e cadastre à mão o que você tem em pronta entrega.">Fornecedor</Titulo>

      {!e.fornecedor_id ? (
        <div className={`${card} text-sm text-zinc-600`}>Esta área é exclusiva de lojas ligadas a um fornecedor parceiro. Se você veio pelo link de divulgação de um fornecedor e esta tela está vazia, fale com o suporte.</div>
      ) : (
        <>
          <div className={`${card} space-y-4`}>
            <div className="flex items-center gap-3">
              {forn?.logo_url && (
                <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={forn.logo_url} alt={forn.nome} className="h-full w-full object-contain" />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Fornecedor conectado</p>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-lg font-bold text-zinc-900">{forn?.nome ?? "Fornecedor"}</p>
                  <Selo cor="verde">Ativo</Selo>
                </div>
              </div>
            </div>
            <p className="text-sm text-zinc-500">Última atualização: {quando(e.forn_ultimo)}. {e.forn_auto ? `Próxima: ${quando(e.forn_proximo)}.` : "Atualização automática pausada."}{e.forn_resumo ? ` (${e.forn_resumo})` : ""}</p>
            <div className="flex items-start justify-between gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
              <div>
                <p className="text-sm font-semibold text-zinc-800">Atualização automática</p>
                <p className="mt-0.5 text-xs text-zinc-500">{e.forn_auto ? "Ligada: o catálogo e o estoque do fornecedor entram sozinhos no intervalo escolhido." : "Desligada: nada muda na sua loja sozinho. Use “Forçar atualização agora” quando quiser puxar o catálogo."}</p>
              </div>
              <button role="switch" aria-checked={e.forn_auto} onClick={() => salva("forn_auto", !e.forn_auto)} className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition ${e.forn_auto ? "bg-[#0A5CFF]" : "bg-zinc-300"}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${e.forn_auto ? "left-[22px]" : "left-0.5"}`} />
              </button>
            </div>
            {e.forn_auto && (
              <div>
                <p className="mb-1.5 text-sm font-semibold text-zinc-800">Atualizar o catálogo a cada</p>
                <div className="flex gap-2">
                  {[2, 12, 24].map((h) => (
                    <button key={h} onClick={() => salva("forn_intervalo", h)} className={e.forn_intervalo === h ? btnPreto : btn}>{h}h</button>
                  ))}
                </div>
              </div>
            )}
            <div>
              <p className="mb-1.5 text-sm font-semibold text-zinc-800">Como definir o preço de venda</p>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => salva("forn_preco_modo", "margem")} className={e.forn_preco_modo !== "manual" ? btnPreto : btn}>Custo + margem automática</button>
                <button onClick={() => salva("forn_preco_modo", "manual")} className={e.forn_preco_modo === "manual" ? btnPreto : btn}>Definir manualmente</button>
              </div>
              {e.forn_preco_modo === "manual" ? (
                <p className="mt-2 text-xs text-zinc-500">Os produtos novos entram sem preço e a atualização nunca mexe nos seus preços. Defina o preço de cada camisa em <Link href="/painel/produtos" className="font-semibold text-[#0A5CFF] underline">Produtos</Link>.</p>
              ) : (
                <div className="mt-3">
                  <p className="mb-1.5 text-sm font-semibold text-zinc-800">Sua margem sobre o custo (R$ por camisa)</p>
                  <div className="flex gap-2">
                    <input className={`${campo} max-w-[8rem]`} inputMode="decimal" value={margem} onChange={(x) => setMargem(x.target.value)} />
                    <button className={btn} onClick={() => salva("forn_margem", Number(margem.replace(",", ".")) || 0)}>Salvar</button>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">Vale na próxima atualização. Produto com preço editado por você não é sobrescrito.</p>
                </div>
              )}
            </div>
            <button className={btnPreto} onClick={agora} disabled={ocupado || !loja.ativa}>{ocupado ? "Atualizando, pode levar até 1 minuto…" : "Forçar atualização agora"}</button>
            <p className="text-xs text-zinc-500">Puxa na hora o catálogo e o estoque do fornecedor, sem esperar o próximo horário. Com a atualização automática ligada, o intervalo escolhido recomeça a contar depois disso.</p>
            <p className="text-xs text-zinc-400">Para trocar de fornecedor, fale com o suporte.</p>
          </div>
        </>
      )}

      <div className={`${card} space-y-2`}>
        <p className="font-semibold text-zinc-900">Seus produtos de pronta entrega</p>
        <p className="text-sm text-zinc-500">Além do catálogo do fornecedor, você pode cadastrar à mão as camisas que tem em estoque, com controle de quantidade por tamanho. Elas ficam junto na sua loja e nunca são alteradas pela atualização automática.</p>
        <Link href="/painel/produtos" className={`${btn} inline-block`}>Cadastrar produtos</Link>
      </div>
    </div>
  );
}
