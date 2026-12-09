"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLoja } from "../../LojaContext";
import { useMsg } from "../../Aviso";
import { btn, btnPreto, campo, card, Titulo } from "../../ui";
import { lerVitrine } from "@/lib/padroes";

type Prod = { id: string; nome: string; categoria: string | null; ativo: boolean; produto_fotos: { url: string; ordem: number }[] };

const LANC = "Lançamentos";
const foto = (p: Prod) => [...p.produto_fotos].sort((a, b) => a.ordem - b.ordem)[0]?.url;

export default function Categorias() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [lista, setLista] = useState<Prod[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [lancIds, setLancIds] = useState<string[]>([]);
  const [lancManual, setLancManual] = useState(false);
  const [carregou, setCarregou] = useState(false);
  const [nova, setNova] = useState("");
  const [aberta, setAberta] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());

  const carrega = useCallback(async () => {
    const [{ data: prods }, { data: l }] = await Promise.all([
      db.from("produtos").select("id,nome,categoria,ativo,produto_fotos(url,ordem)").eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(5000),
      db.from("lojas").select("vitrine").eq("id", loja.id).maybeSingle(),
    ]);
    setLista((prods as Prod[]) ?? []);
    const v = lerVitrine((l as { vitrine?: unknown } | null)?.vitrine, false);
    setExtras(v.categorias.extras);
    setLancIds(v.lancamentos);
    setLancManual(v.lancamentosManual);
    setCarregou(true);
  }, [db, loja.id]);
  useEffect(() => {
    carrega();
  }, [carrega]);

  // Fileira Lançamentos da home: os escolhidos pelo lojista; sem escolha, os 12 mais novos ativos (é o que a loja mostra).
  const noLanc = useMemo(() => {
    const m = new Map(lista.map((p) => [p.id, p]));
    const esc = lancIds.map((id) => m.get(id)).filter((p): p is Prod => !!p && p.ativo);
    return lancManual ? esc.slice(0, 12) : lista.filter((p) => p.ativo).slice(0, 12);
  }, [lista, lancIds, lancManual]);
  const categorias = useMemo(() => {
    const m = new Map<string, number>();
    for (const x of extras) m.set(x, 0);
    for (const p of lista) if (p.categoria) m.set(p.categoria, (m.get(p.categoria) ?? 0) + 1);
    m.delete(LANC);
    return [[LANC, noLanc.length] as [string, number], ...[...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))];
  }, [lista, extras, noLanc]);

  /** Grava a vitrine inteira (as outras configurações são preservadas), mudando só o que a função alterar. */
  async function salvaVitrine(muda: (v: ReturnType<typeof lerVitrine>) => ReturnType<typeof lerVitrine>) {
    const { data } = await db.from("lojas").select("vitrine").eq("id", loja.id).maybeSingle();
    const atual = lerVitrine((data as { vitrine?: unknown } | null)?.vitrine, false);
    const novo = muda(atual);
    const { error } = await db.from("lojas").update({ vitrine: novo }).eq("id", loja.id);
    if (error) throw new Error(error.message);
    setExtras(novo.categorias.extras);
  }

  async function cria() {
    const nome = nova.trim();
    if (!nome) return;
    if (categorias.some(([c]) => c.toLowerCase() === nome.toLowerCase())) return setMsg("Essa categoria já existe.");
    try {
      await salvaVitrine((v) => ({ ...v, categorias: { ...v.categorias, extras: [...v.categorias.extras, nome] } }));
      setNova("");
      setMsg(`Categoria "${nome}" criada.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não consegui criar.");
    }
  }

  async function exclui(nome: string, n: number) {
    const aviso = n > 0 ? `Excluir a categoria "${nome}"? Os ${n} produto(s) dela NÃO serão apagados, só ficam sem categoria.` : `Excluir a categoria "${nome}"?`;
    if (!confirm(aviso)) return;
    try {
      if (n > 0) {
        const { error } = await db.from("produtos").update({ categoria: null }).eq("loja_id", loja.id).eq("categoria", nome);
        if (error) throw new Error(error.message);
      }
      await salvaVitrine((v) => {
        const { [`cat:${nome}`]: _x, ...imagens } = v.imagens;
        void _x;
        return { ...v, imagens, categorias: { ...v.categorias, extras: v.categorias.extras.filter((x) => x !== nome), ocultas: v.categorias.ocultas.filter((x) => x !== nome) } };
      });
      if (aberta === nome) setAberta(null);
      setMsg(`Categoria "${nome}" excluída.`);
      await carrega();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não consegui excluir.");
    }
  }

  /** Lançamentos não troca a categoria do produto: só marca quem aparece na fileira da home. */
  async function moveLanc(ids: string[], entra: boolean) {
    const atual = noLanc.map((p) => p.id);
    const nova = entra ? [...ids.filter((i) => !atual.includes(i)), ...atual] : atual.filter((i) => !ids.includes(i));
    try {
      await salvaVitrine((v) => ({ ...v, lancamentos: nova, lancamentosManual: true }));
      setLancIds(nova);
      setLancManual(true);
      setSel(new Set());
      setMsg(entra ? `${ids.length} produto(s) adicionado(s) em Lançamentos.` : `${ids.length} produto(s) removido(s) de Lançamentos.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não consegui salvar.");
    }
  }

  async function move(ids: string[], categoria: string | null) {
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await db.from("produtos").update({ categoria }).in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
      if (error) return setMsg(error.message);
    }
    setSel(new Set());
    setMsg(categoria ? `${ids.length} produto(s) adicionado(s) em "${categoria}".` : `${ids.length} produto(s) removido(s) da categoria.`);
    await carrega();
  }

  const alterna = (id: string) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (!carregou) return <p className="text-sm text-zinc-500">Carregando...</p>;

  // ---------- Dentro de uma categoria ----------
  if (aberta) {
    const ehLanc = aberta === LANC;
    const dentro = ehLanc ? noLanc : lista.filter((p) => p.categoria === aberta);
    const t = q.trim().toLowerCase();
    const fora = lista.filter((p) => (ehLanc ? !dentro.some((d) => d.id === p.id) : p.categoria !== aberta) && (!t || p.nome.toLowerCase().includes(t))).slice(0, 60);
    const ehLancLinha = ehLanc;
    const linha = (p: Prod) => (
      <label key={p.id} className="flex cursor-pointer items-center gap-3 border-b border-zinc-100 p-2.5 last:border-0 hover:bg-zinc-50">
        <input type="checkbox" checked={sel.has(p.id)} onChange={() => alterna(p.id)} />
        {foto(p) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={foto(p)} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <span className="h-12 w-12 rounded-lg bg-zinc-100" />}
        <span className="min-w-0 flex-1 truncate text-sm font-medium">{p.nome}</span>
        {!ehLancLinha && p.categoria && p.categoria !== aberta && <span className="shrink-0 text-xs text-zinc-500">hoje em: {p.categoria}</span>}
        {!p.ativo && <span className="shrink-0 text-xs text-amber-700">oculto</span>}
      </label>
    );
    const selDentro = dentro.filter((p) => sel.has(p.id)).map((p) => p.id);
    const selFora = fora.filter((p) => sel.has(p.id)).map((p) => p.id);
    return (
      <div className="space-y-6">
        <Titulo sub={`${dentro.length} produto(s) nesta categoria.`} acoes={<button className={btn} onClick={() => { setAberta(null); setSel(new Set()); setQ(""); }}>← Todas as categorias</button>}>
          {aberta}
        </Titulo>
        {msg && <p className="text-sm text-zinc-600">{msg}</p>}

        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Produtos nesta categoria</h2>
            <button className={btn} disabled={!selDentro.length} onClick={() => (ehLanc ? moveLanc(selDentro, false) : move(selDentro, null))}>Remover selecionados ({selDentro.length})</button>
          </div>
          {dentro.length === 0 ? <p className="text-sm text-zinc-500">Nenhum produto ainda. Adicione abaixo.</p> : <div className="max-h-[420px] overflow-y-auto rounded-xl border border-zinc-200">{dentro.map(linha)}</div>}
        </section>

        <section className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Adicionar produtos</h2>
            <button className={btnPreto} disabled={!selFora.length} onClick={() => (ehLanc ? moveLanc(selFora, true) : move(selFora, aberta))}>Adicionar selecionados ({selFora.length})</button>
          </div>
          <p className="mb-3 text-xs text-zinc-500">{ehLanc ? "Lançamentos é a fileira de destaque da página inicial (até 12 produtos). Adicionar aqui não tira o produto da categoria dele." : "Cada produto tem uma categoria só: ao adicionar, ele sai da categoria em que estava."}</p>
          <input className={`${campo} mb-3`} placeholder="Buscar produto pelo nome..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="max-h-[420px] overflow-y-auto rounded-xl border border-zinc-200">{fora.length ? fora.map(linha) : <p className="p-3 text-sm text-zinc-500">Nenhum produto encontrado.</p>}</div>
        </section>
      </div>
    );
  }

  // ---------- Lista de categorias ----------
  return (
    <div className="space-y-6">
      <Titulo sub="Todas as categorias da loja. Clique em uma para ver, adicionar ou remover produtos.">Categorias</Titulo>
      {msg && <p className="text-sm text-zinc-600">{msg}</p>}
      <section className={card}>
        <h2 className="mb-3 font-bold">Nova categoria</h2>
        <div className="flex flex-wrap gap-2">
          <input className={`${campo} !w-72`} placeholder="Ex.: Lançamentos, Promoção..." value={nova} onChange={(e) => setNova(e.target.value)} onKeyDown={(e) => e.key === "Enter" && cria()} />
          <button className={btnPreto} onClick={cria}>Criar categoria</button>
        </div>
      </section>
      <section className={card}>
        {categorias.length === 0 ? (
          <p className="text-sm text-zinc-500">Nenhuma categoria ainda.</p>
        ) : (
          <ul className="divide-y divide-zinc-100">
            {categorias.map(([c, n]) => (
              <li key={c} className="flex items-center gap-3 py-2.5">
                <button className="min-w-0 flex-1 text-left" onClick={() => { setAberta(c); setSel(new Set()); setQ(""); }}>
                  <span className="font-semibold">{c}</span> <span className="text-sm text-zinc-500">({n} produto{n === 1 ? "" : "s"}{c === LANC ? " na fileira da página inicial" : ""})</span>
                </button>
                <button className={btn} onClick={() => { setAberta(c); setSel(new Set()); setQ(""); }}>Abrir</button>
                {c !== LANC && <button className={`${btn} !text-red-600`} onClick={() => exclui(c, n)}>Excluir</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
