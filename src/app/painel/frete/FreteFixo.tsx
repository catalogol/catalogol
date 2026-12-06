"use client";
import { useCallback, useEffect, useState } from "react";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo } from "../ui";
import { REGIOES } from "@/lib/frete-fixo";

type R = { ativo: boolean; valor: string; prazo: string };
type Estado = { ativo: boolean; nome: string; modo: "brasil" | "regioes"; valor_unico: string; prazo_unico: string; gratis_acima: string; regioes: Record<string, R>; estados: Record<string, R> };
const vazio = (): R => ({ ativo: true, valor: "", prazo: "" });
const INICIAL: Estado = { ativo: false, nome: "Frete fixo", modo: "brasil", valor_unico: "", prazo_unico: "", gratis_acima: "", regioes: {}, estados: {} };
const str = (v: unknown) => (v == null ? "" : String(v).replace(".", ","));

export default function FreteFixo() {
  const { db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [e, setE] = useState<Estado>(INICIAL);
  const [carregou, setCarregou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [abreUf, setAbreUf] = useState<string | null>(null);
  const bearer = useCallback(async () => `Bearer ${(await db.auth.getSession()).data.session!.access_token}`, [db]);

  useEffect(() => {
    (async () => {
      const r = await fetch("/api/frete/fixo", { headers: { Authorization: await bearer() } });
      const d = await r.json().catch(() => ({}));
      const c = d.config;
      if (c) {
        const conv = (o: Record<string, { ativo?: boolean; valor?: number | null; prazo?: number | null }>) =>
          Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k, { ativo: v.ativo !== false, valor: str(v.valor), prazo: str(v.prazo) }]));
        setE({ ativo: !!c.ativo, nome: c.nome ?? "Frete fixo", modo: c.modo ?? "brasil", valor_unico: str(c.valor_unico), prazo_unico: str(c.prazo_unico), gratis_acima: str(c.gratis_acima), regioes: conv(c.regioes), estados: conv(c.estados) });
      }
      setCarregou(true);
    })();
  }, [bearer]);

  async function salva(ev: React.FormEvent, ativo = e.ativo) {
    ev.preventDefault();
    setOcupado(true);
    const r = await fetch("/api/frete/fixo", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify({ ...e, ativo }) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui salvar o frete fixo.");
    setE((x) => ({ ...x, ativo }));
    setMsg(ativo ? "Frete fixo salvo! Seus clientes já veem essa opção no carrinho." : "Frete fixo desligado.");
  }

  const reg = (id: string) => e.regioes[id] ?? vazio();
  const setReg = (id: string, p: Partial<R>) => setE((x) => ({ ...x, regioes: { ...x.regioes, [id]: { ...(x.regioes[id] ?? vazio()), ...p } } }));
  const setUf = (uf: string, p: Partial<R>) => setE((x) => ({ ...x, estados: { ...x.estados, [uf]: { ...(x.estados[uf] ?? vazio()), ...p } } }));

  if (!carregou) return null;

  const mini = "w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm";

  return (
    <form onSubmit={(ev) => salva(ev, true)} className={`${card} space-y-5 text-sm`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Frete fixo</h2>
          <p className="mt-0.5 text-zinc-500">Defina você mesmo o valor do frete, sem transportadora. Pode usar junto com o cálculo automático abaixo.</p>
        </div>
        <Selo cor={e.ativo ? "verde" : "cinza"}>{e.ativo ? "Ativo" : "Desligado"}</Selo>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        {([["brasil", "Um valor para todo o Brasil", "Mesmo preço em qualquer CEP."], ["regioes", "Um valor por região", "Norte, Nordeste, Centro-Oeste, Sudeste e Sul."]] as const).map(([m, t, d]) => (
          <button key={m} type="button" onClick={() => setE({ ...e, modo: m })} className={`rounded-2xl border-2 p-3 text-left transition ${e.modo === m ? "border-[#0a5cff] bg-blue-50/60" : "border-zinc-200 hover:border-zinc-300"}`}>
            <p className="font-bold">{t}</p>
            <p className="text-xs text-zinc-500">{d}</p>
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">Nome que o cliente vê
          <input className={`${campo} mt-1`} value={e.nome} onChange={(x) => setE({ ...e, nome: x.target.value })} placeholder="Frete fixo" maxLength={40} />
        </label>
        {e.modo === "brasil" && (
          <label className="block">Valor do frete (R$)
            <input className={`${campo} mt-1`} inputMode="decimal" value={e.valor_unico} onChange={(x) => setE({ ...e, valor_unico: x.target.value })} placeholder="25,00 (0 = grátis)" />
          </label>
        )}
        <label className="block">Prazo padrão (dias)
          <input className={`${campo} mt-1`} inputMode="numeric" value={e.prazo_unico} onChange={(x) => setE({ ...e, prazo_unico: x.target.value })} placeholder="Opcional" />
        </label>
        <label className="block">Frete grátis acima de R$
          <input className={`${campo} mt-1`} inputMode="decimal" value={e.gratis_acima} onChange={(x) => setE({ ...e, gratis_acima: x.target.value })} placeholder="Opcional" />
        </label>
      </div>

      {e.modo === "regioes" && (
        <div className="space-y-2">
          <p className="font-medium">Valor por região</p>
          {REGIOES.map((r) => {
            const v = reg(r.id);
            return (
              <div key={r.id} className={`grid items-center gap-2 rounded-xl border p-3 sm:grid-cols-[1.3fr_1fr_1fr_auto] ${v.ativo ? "border-zinc-200" : "border-zinc-200 bg-zinc-50 opacity-70"}`}>
                <div><p className="font-semibold">{r.nome}</p><p className="text-xs text-zinc-500">{r.ufs.join(", ")}</p></div>
                <input className={mini} inputMode="decimal" disabled={!v.ativo} value={v.valor} onChange={(x) => setReg(r.id, { valor: x.target.value })} placeholder="R$ valor" />
                <input className={mini} inputMode="numeric" disabled={!v.ativo} value={v.prazo} onChange={(x) => setReg(r.id, { prazo: x.target.value })} placeholder="Dias (opcional)" />
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={v.ativo} onChange={(x) => setReg(r.id, { ativo: x.target.checked })} /> Entrega</label>
              </div>
            );
          })}
        </div>
      )}

      <div>
        <p className="mb-1 font-medium">Personalizar por estado <span className="font-normal text-zinc-500">(opcional)</span></p>
        <p className="mb-2 text-xs text-zinc-500">Clique no estado para definir um valor ou prazo só dele, ou para deixar de entregar lá. Vale por cima do valor da região ou do Brasil.</p>
        <div className="flex flex-wrap gap-1.5">
          {REGIOES.flatMap((r) => r.ufs).sort().map((uf) => {
            const p = e.estados[uf];
            const mexido = !!p && (p.ativo === false || p.valor !== "" || p.prazo !== "");
            return (
              <button key={uf} type="button" onClick={() => setAbreUf(abreUf === uf ? null : uf)} className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${abreUf === uf ? "border-[#0a5cff] bg-blue-50" : mexido ? (p.ativo === false ? "border-red-300 bg-red-50 text-red-700" : "border-emerald-400 bg-emerald-50 text-emerald-800") : "border-zinc-300 hover:border-zinc-400"}`}>{uf}</button>
            );
          })}
        </div>
        {abreUf && (() => {
          const v = e.estados[abreUf] ?? vazio();
          return (
            <div className="mt-3 grid items-center gap-2 rounded-xl border border-[#0a5cff]/40 bg-blue-50/40 p-3 sm:grid-cols-[auto_1fr_1fr_auto_auto]">
              <p className="font-bold">{abreUf}</p>
              <input className={mini} inputMode="decimal" disabled={!v.ativo} value={v.valor} onChange={(x) => setUf(abreUf, { valor: x.target.value })} placeholder="R$ (vazio = usa o da região)" />
              <input className={mini} inputMode="numeric" disabled={!v.ativo} value={v.prazo} onChange={(x) => setUf(abreUf, { prazo: x.target.value })} placeholder="Dias (opcional)" />
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={v.ativo} onChange={(x) => setUf(abreUf, { ativo: x.target.checked })} /> Entrega</label>
              <button type="button" onClick={() => { setE((x) => { const resto = { ...x.estados }; delete resto[abreUf]; return { ...x, estados: resto }; }); }} className="text-xs font-semibold text-zinc-500 hover:underline">Limpar</button>
            </div>
          );
        })()}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={ocupado} className={btnPreto}>{ocupado ? "Salvando..." : e.ativo ? "Salvar frete fixo" : "Ativar frete fixo"}</button>
        {e.ativo && <button type="button" disabled={ocupado} onClick={(ev) => salva(ev as unknown as React.FormEvent, false)} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:bg-zinc-50 disabled:opacity-50">Desligar</button>}
        {msg && <span className="text-sm text-zinc-600">{msg}</span>}
      </div>
    </form>
  );
}
