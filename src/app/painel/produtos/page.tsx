"use client";
import { useMsg } from "../Aviso";
import { CADASTRO_POR_FOTO } from "@/lib/recursos";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";
import { FORNECEDOR_URL } from "@/lib/fornecedor";
import { parseTitulo } from "@/lib/yupoo/parse-title";

type Prod = { id: string; nome: string; categoria: string | null; time_nome: string | null; preco: number | null; ativo: boolean; produto_fotos: { url: string; ordem: number }[] };

const PAG = 30;

export default function Produtos() {
  const { loja, db } = useLoja();
  const [lista, setLista] = useState<Prod[]>([]);
  const [carregou, setCarregou] = useState(false);
  const [temForn, setTemForn] = useState(true); // só mostra "use o nosso" quando a loja ainda não tem fornecedor
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"todos" | "ativo" | "oculto" | "sem-preco">("todos");
  const [cat, setCat] = useState("");
  const [pag, setPag] = useState(0);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [lote, setLote] = useState<"" | "preco" | "reajuste" | "categoria">("");
  const [valor, setValor] = useState("");
  const [msg, setMsg] = useMsg();

  const carrega = useCallback(async () => {
    const { data } = await db.from("produtos").select("id,nome,categoria,time_nome,preco,ativo,produto_fotos(url,ordem)").eq("loja_id", loja.id).order("criado_em", { ascending: false }).limit(2000);
    setLista((data as Prod[]) ?? []);
    setCarregou(true);
  }, [db, loja.id]);
  useEffect(() => {
    (async () => {
      const { data } = await db.rpc("tem_parceiro");
      setTemForn(!!data);
    })();
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  // A seleção vale só para o que está na tela: trocou categoria, busca ou status, recomeça (evita aplicar o preço de uma categoria em outra).
  useEffect(() => { setSel(new Set()); setLote(""); }, [cat, q, status]);

  const categorias = useMemo(() => [...new Set(lista.map((p) => p.categoria).filter(Boolean) as string[])].sort(), [lista]);
  const filtrados = useMemo(() => {
    const t = q.trim().toLowerCase();
    return lista.filter(
      (p) =>
        (!t || p.nome.toLowerCase().includes(t) || (p.time_nome ?? "").toLowerCase().includes(t)) &&
        (!cat || p.categoria === cat) &&
        (status === "todos" || (status === "ativo" && p.ativo) || (status === "oculto" && !p.ativo) || (status === "sem-preco" && p.preco == null)),
    );
  }, [lista, q, cat, status]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / PAG));
  const pagina = filtrados.slice(pag * PAG, pag * PAG + PAG);
  const todosNaPagina = pagina.length > 0 && pagina.every((p) => sel.has(p.id));

  function alterna(id: string) {
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }
  function selecionaPagina() {
    setSel((s) => {
      const n = new Set(s);
      pagina.forEach((p) => (todosNaPagina ? n.delete(p.id) : n.add(p.id)));
      return n;
    });
  }

  async function aplica(campos: Record<string, unknown>, ids = [...sel]) {
    setMsg("Salvando...");
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await db.from("produtos").update(campos).in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
      if (error) return setMsg(error.message);
    }
    setMsg(`${ids.length} produto(s) atualizado(s).`);
    setSel(new Set());
    await carrega();
  }

  /** Categoria pelo nome (para produtos sem título original, como os de importação por planilha). */
  const categoriaPeloNome = (nome: string) => {
    const t = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (/calc|short|bermuda/.test(t)) return "Calção";
    if (/retro/.test(t)) return "Retrô";
    if (/infantil|kids|crian/.test(t)) return "Infantil";
    if (/feminin|women/.test(t)) return "Feminino";
    if (/jogador|player/.test(t)) return "Jogador";
    if (/goleiro/.test(t)) return "Goleiro";
    if (/agasalho|jaqueta|corta ?vento/.test(t)) return "Agasalho";
    if (/treino|training/.test(t)) return "Treino";
    if (/^conjunto/.test(t)) return "Conjunto";
    return "Torcedor";
  };

  /** Devolve a categoria automática (Torcedor, Retrô, Jogador, Feminino, Infantil, Treino...) de todos os produtos do Yupoo, lida do título original. */
  async function refazCategorias() {
    if (!confirm("Refazer as categorias de todos os produtos pelo título/nome (Torcedor, Retrô, Jogador, Feminino, Infantil, Treino...)? Categorias que você trocou à mão voltam ao automático. Produtos de fornecedor não são alterados.")) return;
    setMsg("Refazendo categorias...");
    const porCat = new Map<string, string[]>();
    for (let ini = 0; ini < 100000; ini += 1000) {
      const { data, error } = await db.from("produtos").select("id,nome,categoria,titulo_original,forn_ref").eq("loja_id", loja.id).is("forn_ref", null).order("id").range(ini, ini + 999);
      if (error) return setMsg(error.message);
      for (const l of data ?? []) {
        const c = l.titulo_original ? parseTitulo(l.titulo_original).categoria : categoriaPeloNome(l.nome ?? "");
        if (c && c !== l.categoria) porCat.set(c, [...(porCat.get(c) ?? []), l.id]);
      }
      if (!data || data.length < 1000) break;
    }
    let feitos = 0;
    for (const [c, ids] of porCat) {
      for (let i = 0; i < ids.length; i += 100) {
        const { error } = await db.from("produtos").update({ categoria: c }).in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
        if (error) return setMsg(error.message);
        feitos += Math.min(100, ids.length - i);
        setMsg(`Refazendo categorias... ${feitos}`);
      }
    }
    setMsg(`Pronto: ${feitos} produto(s) com a categoria refeita.`);
    await carrega();
  }

  /** Refaz os nomes (e o time/temporada) de todos os produtos do Yupoo em português, a partir do título original do fornecedor. */
  async function traduzNomes() {
    if (!confirm("Traduzir os nomes de todos os produtos para português? Nomes que você editou à mão em produtos do Yupoo também serão refeitos.")) return;
    setMsg("Traduzindo nomes...");
    const linhas: { id: string; nome: string; time_nome: string | null; temporada: string | null; modelo: string | null; titulo_original: string | null }[] = [];
    for (let ini = 0; ini < 100000; ini += 1000) {
      const { data, error } = await db.from("produtos").select("id,nome,time_nome,temporada,modelo,titulo_original").eq("loja_id", loja.id).not("titulo_original", "is", null).order("id").range(ini, ini + 999);
      if (error) return setMsg(error.message);
      linhas.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    const mudar = linhas.flatMap((l) => {
      const p = parseTitulo(l.titulo_original ?? "");
      const novo = { nome: p.nome, time_nome: p.time, temporada: p.temporada, modelo: p.modelo };
      return novo.nome !== l.nome || novo.time_nome !== l.time_nome || novo.temporada !== l.temporada || novo.modelo !== l.modelo ? [{ id: l.id, novo }] : [];
    });
    let feitos = 0;
    for (let i = 0; i < mudar.length; i += 15) {
      await Promise.all(mudar.slice(i, i + 15).map((m) => db.from("produtos").update(m.novo).eq("id", m.id).eq("loja_id", loja.id)));
      feitos = Math.min(mudar.length, i + 15);
      setMsg(`Traduzindo nomes... ${feitos} de ${mudar.length}`);
    }
    setMsg(`Pronto: ${mudar.length} nome(s) traduzido(s).`);
    await carrega();
  }

  async function aplicaLote() {
    const ids = [...sel];
    const n = Number(valor.replace(",", "."));
    if (lote === "categoria") {
      if (!valor.trim()) return;
      if (!confirm(`Trocar a categoria de ${ids.length} produto(s) para "${valor.trim()}"?`)) return;
      await aplica({ categoria: valor.trim() });
    } else if (lote === "preco") {
      if (!(n >= 0) || valor.trim() === "") return setMsg("Digite um preço válido.");
      if (!confirm(`Definir o preço de ${ids.length} produto(s) como R$ ${valor.trim()}?`)) return;
      await aplica({ preco: n });
    } else if (lote === "reajuste") {
      if (!Number.isFinite(n) || valor.trim() === "") return setMsg("Digite a porcentagem (ex.: 10 ou -5).");
      setMsg("Salvando...");
      for (const id of ids) {
        const p = lista.find((x) => x.id === id);
        if (p?.preco != null) await db.from("produtos").update({ preco: Math.max(0, Math.round(p.preco * (1 + n / 100) * 100) / 100) }).eq("id", id).eq("loja_id", loja.id);
      }
      setMsg("Preços reajustados.");
      setSel(new Set());
      await carrega();
    }
    setLote("");
    setValor("");
  }

  async function exclui() {
    const ids = [...sel];
    if (!confirm(`Excluir ${ids.length} produto(s) para sempre? Isso não pode ser desfeito.`)) return;
    setMsg("Excluindo...");
    for (let i = 0; i < ids.length; i += 100) {
      const { error } = await db.from("produtos").delete().in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
      if (error) return setMsg(error.message);
    }
    setSel(new Set());
    setMsg(`${ids.length} produto(s) excluído(s).`);
    await carrega();
  }

  const capa = (p: Prod) => [...p.produto_fotos].sort((a, b) => a.ordem - b.ordem)[0]?.url;

  return (
    <div>
      <Titulo
        acoes={
          <>
            <button type="button" onClick={traduzNomes} className={btn}>Traduzir nomes</button>
            <button type="button" onClick={refazCategorias} className={btn}>Refazer categorias</button>
            <Link href="/painel/produtos/importar" className={btn}>Importar do Yupoo</Link>
            <Link href="/painel/produtos/importar-csv" className={btn}>Importar de CSV</Link>
          {CADASTRO_POR_FOTO && <Link href="/painel/produtos/por-foto" className={btn}>Cadastrar por foto</Link>}
            <Link href="/painel/produtos/novo" className={btnPreto}>Adicionar produto</Link>
          </>
        }
      >
        Produtos
      </Titulo>

      {!temForn && <div className={`${card} mb-4 flex flex-wrap items-center justify-between gap-3 border-[#0a5cff]/30 bg-blue-50/50`}>
        <div className="min-w-0">
          <p className="font-bold">Não tem fornecedor? Use o nosso.</p>
          <p className="text-sm text-zinc-600">Importe as camisas de time dos principais clubes direto do fornecedor parceiro da Catalogol.</p>
          <a href={FORNECEDOR_URL} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-sm font-semibold text-[#0a5cff] underline">{FORNECEDOR_URL}</a>
        </div>
        <Link href="/painel/produtos/importar?fornecedor=1" className={btnPreto}>Usar o nosso fornecedor</Link>
      </div>}

      <div className={`${card} !p-0 overflow-hidden`}>
        <div className="flex flex-wrap gap-2 border-b border-zinc-100 p-3">
          <input className={`${campo} !w-56`} placeholder="Buscar por nome ou time" value={q} onChange={(e) => { setQ(e.target.value); setPag(0); }} />
          <select className={`${campo} !w-40`} value={status} onChange={(e) => { setStatus(e.target.value as typeof status); setPag(0); }}>
            <option value="todos">Todos os status</option>
            <option value="ativo">No ar</option>
            <option value="oculto">Ocultos</option>
            <option value="sem-preco">Sem preço</option>
          </select>
          <select className={`${campo} !w-44`} value={cat} onChange={(e) => { setCat(e.target.value); setPag(0); }}>
            <option value="">Todas as categorias</option>
            {categorias.map((c) => <option key={c}>{c}</option>)}
          </select>
          {filtrados.length > 0 && <button className={btn} onClick={() => setSel(sel.size === filtrados.length ? new Set() : new Set(filtrados.map((p) => p.id)))}>{sel.size === filtrados.length ? "Limpar seleção" : `Selecionar todos (${filtrados.length})`}</button>}
          <span className="ml-auto self-center text-sm text-zinc-500">{filtrados.length} produto(s)</span>
        </div>

        {sel.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-100 bg-zinc-50 p-3 text-sm">
            <b>{sel.size} selecionado(s){cat ? ` em ${cat}` : ""}</b>
            <button className={btn} onClick={() => aplica({ ativo: true })}>Mostrar</button>
            <button className={btn} onClick={() => aplica({ ativo: false })}>Ocultar</button>
            <button className={btn} onClick={() => { setLote("preco"); setValor(""); }}>Definir preço</button>
            <button className={btn} onClick={() => { setLote("reajuste"); setValor(""); }}>Reajustar %</button>
            <button className={btn} onClick={() => { setLote("categoria"); setValor(""); }}>Trocar categoria</button>
            <button className={`${btn} text-red-700`} onClick={exclui}>Excluir</button>
            <button className="ml-auto rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200" onClick={() => setSel(new Set())}>Limpar seleção</button>
            {lote && (
              <div className="flex w-full items-center gap-2">
                <input autoFocus className={`${campo} !w-56`} value={valor} onChange={(e) => setValor(e.target.value)} placeholder={lote === "preco" ? "Preço, ex.: 129,90" : lote === "reajuste" ? "Porcentagem, ex.: 10 ou -5" : "Nova categoria"} onKeyDown={(e) => e.key === "Enter" && aplicaLote()} />
                <button className={btnPreto} onClick={aplicaLote}>Aplicar</button>
                <button className={btn} onClick={() => setLote("")}>Cancelar</button>
              </div>
            )}
          </div>
        )}
        {msg && <p className="border-b border-zinc-100 px-3 py-2 text-sm text-zinc-600">{msg}</p>}

        <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-zinc-50 text-left text-xs text-zinc-500">
            <tr>
              <th className="w-10 p-3"><input type="checkbox" checked={todosNaPagina} onChange={selecionaPagina} aria-label="Selecionar todos" /></th>
              <th className="p-3">Produto</th>
              <th className="hidden p-3 sm:table-cell">Categoria</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Preço</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {pagina.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-50">
                <td className="p-3"><input type="checkbox" checked={sel.has(p.id)} onChange={() => alterna(p.id)} aria-label={`Selecionar ${p.nome}`} /></td>
                <td className="p-3">
                  <Link href={`/painel/produtos/${p.id}`} className="flex items-center gap-3">
                    {capa(p) ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={capa(p)} alt="" className="h-10 w-10 rounded-md border border-zinc-200 object-cover" /> : <span className="h-10 w-10 rounded-md bg-zinc-100" />}
                    <span className="font-medium">{p.nome}</span>
                  </Link>
                </td>
                <td className="hidden p-3 text-zinc-600 sm:table-cell">{p.categoria}</td>
                <td className="p-3">{p.ativo ? <Selo cor="verde">No ar</Selo> : <Selo cor="cinza">Oculto</Selo>}</td>
                <td className="p-3 text-right">{p.preco == null ? <Selo cor="amarelo">Sem preço</Selo> : brl(p.preco)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {carregou && filtrados.length === 0 && (
          <p className="p-6 text-sm text-zinc-500">{lista.length === 0 ? "Você ainda não tem produtos. Importe do Yupoo ou adicione manualmente." : "Nenhum produto com esses filtros."}</p>
        )}
        {paginas > 1 && (
          <div className="flex items-center justify-center gap-3 border-t border-zinc-100 p-3 text-sm">
            <button className={btn} disabled={pag === 0} onClick={() => setPag(pag - 1)}>←</button>
            Página {pag + 1} de {paginas}
            <button className={btn} disabled={pag >= paginas - 1} onClick={() => setPag(pag + 1)}>→</button>
          </div>
        )}
      </div>
    </div>
  );
}
