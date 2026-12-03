"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useMsg } from "../../Aviso";
import { useLoja } from "../../LojaContext";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../../ui";
import { expandeTamanhos } from "@/lib/tamanhos";

type Estoque = Record<string, number>;
type Prod = { id: string; nome: string; categoria: string | null; tamanhos: string | null; ativo: boolean; rastrear_estoque: boolean; estoque: Estoque | null };
const PAG = 25;
const total = (e: Estoque) => Object.values(e).reduce((s, n) => s + (Number(n) || 0), 0);

export default function EstoquePagina() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [lista, setLista] = useState<Prod[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState<"todos" | "rastreados" | "esgotados" | "sem">("todos");
  const [pag, setPag] = useState(0);
  const [edit, setEdit] = useState<Record<string, { rastrear: boolean; est: Estoque }>>({});
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState("10");
  const [ocupado, setOcupado] = useState(false);

  const carrega = useCallback(async () => {
    const { data, error } = await db.from("produtos").select("id,nome,categoria,tamanhos,ativo,rastrear_estoque,estoque").eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(2000);
    if (error) setMsg("Não consegui carregar o estoque.");
    setLista((data as Prod[]) ?? []);
    setCarregou(true);
  }, [db, loja.id, setMsg]);
  useEffect(() => { carrega(); }, [carrega]);

  const tams = (p: Prod) => [...new Set(expandeTamanhos(p.tamanhos))];
  const atual = (p: Prod) => edit[p.id] ?? { rastrear: p.rastrear_estoque, est: p.estoque ?? {} };

  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase();
    return lista.filter((p) => {
      if (t && !p.nome.toLowerCase().includes(t)) return false;
      if (filtro === "rastreados") return p.rastrear_estoque;
      if (filtro === "sem") return !p.rastrear_estoque;
      if (filtro === "esgotados") return p.rastrear_estoque && total(p.estoque ?? {}) === 0;
      return true;
    });
  }, [lista, q, filtro]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / PAG));
  const pagina = filtrados.slice(pag * PAG, pag * PAG + PAG);

  const muda = (p: Prod, parcial: Partial<{ rastrear: boolean; est: Estoque }>) => setEdit((e) => ({ ...e, [p.id]: { ...atual(p), ...parcial } }));
  const setQtd = (p: Prod, tam: string, v: string) => muda(p, { est: { ...atual(p).est, [tam]: Math.max(0, Math.min(99999, parseInt(v.replace(/\D/g, ""), 10) || 0)) } });

  async function salva(p: Prod) {
    const a = atual(p);
    const est: Estoque = {};
    for (const t of tams(p)) est[t] = Number(a.est[t]) || 0;
    const { error } = await db.from("produtos").update({ rastrear_estoque: a.rastrear, estoque: est }).eq("id", p.id);
    if (error) return setMsg("Não consegui salvar o estoque. Tente de novo.");
    setLista((l) => l.map((x) => (x.id === p.id ? { ...x, rastrear_estoque: a.rastrear, estoque: est } : x)));
    setEdit((e) => { const n = { ...e }; delete n[p.id]; return n; });
    setMsg("Estoque salvo!");
  }

  async function aplicaLote(ligar: boolean) {
    const ids = [...sel];
    if (!ids.length) return;
    const n = Math.max(0, parseInt(lote, 10) || 0);
    setOcupado(true);
    let erro = false;
    for (const id of ids) {
      const p = lista.find((x) => x.id === id);
      if (!p) continue;
      const est: Estoque = {};
      for (const t of tams(p)) est[t] = ligar ? n : (p.estoque?.[t] ?? 0);
      const { error } = await db.from("produtos").update({ rastrear_estoque: ligar, ...(ligar ? { estoque: est } : {}) }).eq("id", id);
      if (error) erro = true;
    }
    setOcupado(false);
    setSel(new Set());
    setEdit({});
    await carrega();
    setMsg(erro ? "Alguns produtos não foram atualizados." : ligar ? `Estoque ligado em ${ids.length} produto(s), com ${n} unidade(s) por tamanho.` : `Controle de estoque desligado em ${ids.length} produto(s).`);
  }

  const todosNaPag = pagina.length > 0 && pagina.every((p) => sel.has(p.id));
  const rastreados = lista.filter((p) => p.rastrear_estoque);
  const esgotados = rastreados.filter((p) => total(p.estoque ?? {}) === 0).length;

  return (
    <div className="space-y-4">
      <Titulo sub="Ligue o controle em cada produto e informe quantas peças você tem por tamanho. A cada venda o sistema desconta sozinho, e se o pedido for cancelado a peça volta.">Estoque</Titulo>

      <div className="flex flex-wrap gap-2 text-sm">
        <Selo cor="azul">{rastreados.length} com controle</Selo>
        {esgotados > 0 && <Selo cor="vermelho">{esgotados} esgotado(s)</Selo>}
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <input className={`${campo} sm:col-span-2`} placeholder="Buscar produto" value={q} onChange={(e) => { setQ(e.target.value); setPag(0); }} />
        <select className={campo} value={filtro} onChange={(e) => { setFiltro(e.target.value as typeof filtro); setPag(0); }}>
          <option value="todos">Todos os produtos</option><option value="rastreados">Com controle de estoque</option><option value="esgotados">Esgotados</option><option value="sem">Sem controle</option>
        </select>
      </div>

      {sel.size > 0 && (
        <div className={`${card} flex flex-wrap items-center gap-2 text-sm`}>
          <b>{sel.size} selecionado(s)</b>
          <span className="text-zinc-500">· ligar com</span>
          <input className={`${campo} !w-20 text-center`} inputMode="numeric" value={lote} onChange={(e) => setLote(e.target.value.replace(/\D/g, "").slice(0, 5))} />
          <span className="text-zinc-500">unidades por tamanho</span>
          <button disabled={ocupado} onClick={() => aplicaLote(true)} className={btnPreto}>{ocupado ? "Aplicando..." : "Ligar controle"}</button>
          <button disabled={ocupado} onClick={() => aplicaLote(false)} className={btn}>Desligar controle</button>
          <button onClick={() => setSel(new Set())} className="px-2 text-zinc-500">Limpar</button>
        </div>
      )}

      <div className={`${card} !p-0 overflow-hidden`}>
        <label className="flex items-center gap-3 border-b border-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-500">
          <input type="checkbox" checked={todosNaPag} onChange={() => setSel((s) => { const n = new Set(s); pagina.forEach((p) => (todosNaPag ? n.delete(p.id) : n.add(p.id))); return n; })} />
          Selecionar esta página
        </label>
        {carregou && pagina.length === 0 && <p className="p-6 text-sm text-zinc-500">Nenhum produto encontrado.</p>}
        <ul className="divide-y divide-zinc-100">
          {pagina.map((p) => {
            const a = atual(p);
            const mudou = !!edit[p.id];
            const ts = tams(p);
            return (
              <li key={p.id} className="space-y-3 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <input type="checkbox" className="mt-1" checked={sel.has(p.id)} onChange={() => setSel((s) => { const n = new Set(s); if (n.has(p.id)) n.delete(p.id); else n.add(p.id); return n; })} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{p.nome}</p>
                    <p className="text-xs text-zinc-400">{p.categoria ?? "Sem categoria"}{!p.ativo && " · oculto"}</p>
                  </div>
                  {p.rastrear_estoque && !mudou && (total(p.estoque ?? {}) === 0 ? <Selo cor="vermelho">Esgotado</Selo> : <Selo cor="verde">{total(p.estoque ?? {})} un.</Selo>)}
                  <label className="flex shrink-0 cursor-pointer items-center gap-2 font-semibold">
                    <button type="button" role="switch" aria-checked={a.rastrear} onClick={() => muda(p, { rastrear: !a.rastrear })} className={`relative h-6 w-11 rounded-full transition ${a.rastrear ? "bg-[#0A5CFF]" : "bg-zinc-300"}`}>
                      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${a.rastrear ? "left-[22px]" : "left-0.5"}`} />
                    </button>
                    <span className="hidden sm:inline">Rastrear estoque</span>
                  </label>
                </div>
                {a.rastrear && (
                  <div className="ml-7 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      {ts.map((t) => (
                        <label key={t} className="w-[72px] text-center text-xs font-semibold text-zinc-500">{t}
                          <input className={`${campo} mt-1 text-center !px-1 ${(a.est[t] ?? 0) === 0 ? "!border-rose-300" : ""}`} inputMode="numeric" value={a.est[t] ?? 0} onChange={(e) => setQtd(p, t, e.target.value)} onFocus={(e) => e.currentTarget.select()} />
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-zinc-400">Tamanho com 0 aparece como esgotado no catálogo e não pode ser comprado.</p>
                  </div>
                )}
                {mudou && <div className="ml-7"><button onClick={() => salva(p)} className={btnPreto}>Salvar estoque</button> <button onClick={() => setEdit((e) => { const n = { ...e }; delete n[p.id]; return n; })} className="px-3 text-zinc-500">Desfazer</button></div>}
              </li>
            );
          })}
        </ul>
      </div>

      {paginas > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button disabled={pag === 0} onClick={() => setPag(pag - 1)} className={btn}>Anterior</button>
          <span className="text-zinc-500">{pag + 1} de {paginas}</span>
          <button disabled={pag >= paginas - 1} onClick={() => setPag(pag + 1)} className={btn}>Próxima</button>
        </div>
      )}
    </div>
  );
}
