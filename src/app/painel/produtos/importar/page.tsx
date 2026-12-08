"use client";
import { useMsg } from "../../Aviso";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FORNECEDOR_LIMITE, FORNECEDOR_URL, ehClubePrincipal } from "@/lib/fornecedor";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Album = {
  esportivo: boolean;
  id: string;
  titulo: string;
  url: string;
  capa: string | null;
  jaImportado: boolean;
  previa: { nome: string; categoria: string; time?: string | null };
};

export default function Importar() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [url, setUrl] = useState("");
  const [pagina, setPagina] = useState(1);
  const [albuns, setAlbuns] = useState<Album[]>([]);
  const [temMais, setTemMais] = useState(false);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [semValor, setSemValor] = useState(false);
  const [traduzir, setTraduzir] = useState(true);
  const [msg, setMsg] = useMsg();
  const [ocupado, setOcupado] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  // "Puxar todos": varre todas as páginas do Yupoo e importa os álbuns novos
  const [todos, setTodos] = useState<Album[] | null>(null);
  const [fase, setFase] = useState<"parado" | "lendo" | "pronto" | "importando">("parado");
  const [progresso, setProgresso] = useState({ feitos: 0, falhas: 0, total: 0 });
  const parar = useRef(false);
  const [escopo, setEscopo] = useState<"esportivo" | "tudo">("esportivo");
  // "Usar o nosso fornecedor": link já preenchido, só os principais clubes e no máximo 1500 produtos
  const [usaForn, setUsaForn] = useState(false);
  const [temForn, setTemForn] = useState(true);
  const [principais, setPrincipais] = useState(false);
  const [limite, setLimite] = useState(FORNECEDOR_LIMITE);
  const entra = (a: Album) => (escopo === "tudo" || a.esportivo) && (!principais || ehClubePrincipal(a.previa.time ?? a.previa.nome));
  function usarFornecedor() {
    setUsaForn(true);
    setUrl(FORNECEDOR_URL);
    setPrincipais(true);
    setEscopo("esportivo");
  }
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("fornecedor")) usarFornecedor();
  }, []);

  useEffect(() => {
    (async () => {
      const { data } = await db.auth.getSession();
      if (!data.session) return router.replace("/entrar");
      setToken(data.session.access_token);
      const { data: l } = await db.from("lojas").select("id").eq("dono_id", data.session.user.id).maybeSingle();
      const { data: tp } = await db.rpc("tem_parceiro");
      setTemForn(!!tp);
      if (!l) return router.replace("/painel");
      setLojaId(l.id);
    })();
  }, [db, router]);

  const categorias = useMemo(() => [...new Set([...albuns, ...(todos ?? [])].filter((a) => escopo === "tudo" || a.esportivo).map((a) => a.previa.categoria))].sort(), [albuns, todos, escopo]);

  async function chama(caminho: string, corpo: object) {
    // O login expira em ~1h e a importação em massa dura mais: pega a sessão renovada a cada chamada.
    const { data: s } = await db.auth.getSession();
    const r = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? token}` },
      body: JSON.stringify(corpo),
    });
    return { ok: r.ok, dados: await r.json().catch(() => ({ erro: `Erro ${r.status}` })) };
  }

  async function carrega(p: number) {
    if (!lojaId) return;
    setOcupado(true);
    setMsg("");
    const { ok, dados } = await chama("/api/importar/albuns", { lojaId, url, pagina: p });
    setOcupado(false);
    if (!ok) return setMsg(dados.erro ?? "Erro ao ler o Yupoo.");
    setPagina(p);
    setAlbuns(dados.albuns);
    setTemMais(dados.temMais);
    setMarcados(new Set());
  }


  async function varreTudo() {
    if (!lojaId || !url) return;
    parar.current = false;
    setFase("lendo");
    setLog([]);
    setMsg("");
    setTodos(null);
    const achados: Album[] = [];
    const vistos = new Set<string>();
    for (let p = 1; p <= 500 && !parar.current; p++) {
      setMsg(`Lendo o Yupoo... página ${p} (${achados.length} álbuns até agora)`);
      const { ok, dados } = await chama("/api/importar/albuns", { lojaId, url, pagina: p });
      if (!ok) {
        setMsg(dados.erro ?? "Erro ao ler o Yupoo.");
        if (achados.length === 0) return setFase("parado");
        break;
      }
      let novos = 0;
      for (const a of dados.albuns as Album[]) if (!vistos.has(a.id)) { vistos.add(a.id); achados.push(a); novos++; }
      if (!dados.temMais || novos === 0) break;
    }
    setTodos(achados);
    setAlbuns([]);
    const jaTem = achados.filter((a) => a.jaImportado).length;
    const outros = achados.filter((a) => !a.jaImportado && !a.esportivo).length;
    setMsg(`Encontrei ${achados.length} álbuns no Yupoo: ${jaTem} você já tem e ${achados.length - jaTem} novos (${achados.length - jaTem - outros} esportivos e ${outros} de outros tipos, como shorts e roupas casuais).`);
    setFase("pronto");
  }

  async function importaTodos() {
    if (!lojaId || !todos) return;
    const fila = todos.filter((a) => !a.jaImportado && entra(a)).slice(0, principais ? Math.max(1, limite) : undefined);
    if (fila.length === 0) return;
    parar.current = false;
    setFase("importando");
    setLog([]);
    let feitos = 0;
    let falhas = 0;
    let i = 0;
    setProgresso({ feitos: 0, falhas: 0, total: fila.length });
    async function trabalhador() {
      while (!parar.current) {
        const a = fila[i++];
        if (!a) return;
        const preco = Number((precos[a.previa.categoria] ?? "").replace(",", "."));
        const { ok, dados } = await chama("/api/importar/produto", { lojaId, albumUrl: a.url, capa: a.capa, preco: !semValor && preco > 0 ? preco : null, traduzir });
        if (ok) {
          feitos++;
          setTodos((t) => t && t.map((y) => (y.id === a.id ? { ...y, jaImportado: true } : y)));
        } else falhas++;
        setProgresso({ feitos, falhas, total: fila.length });
        setLog((l) => [`${ok ? "✓" : "✗"} ${a.previa.nome}${ok ? (dados.capaAchada === false ? " (atenção: capa não encontrada)" : "") : ": " + dados.erro}`, ...l].slice(0, 200));
      }
    }
    await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
    setFase("pronto");
    setMsg(parar.current ? `Parado: ${feitos} importados, ${falhas} com erro. Clique em “Puxar todos” de novo para continuar de onde parou.` : `Pronto! ${feitos} produtos importados${falhas ? `, ${falhas} com erro (clique em “Puxar todos” de novo para tentar só os que faltam)` : ""}.`);
  }

  function alterna(id: string) {
    const n = new Set(marcados);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setMarcados(n);
  }

  function marcaNovos() {
    setMarcados(new Set(albuns.filter((a) => !a.jaImportado && entra(a)).map((a) => a.id)));
  }

  async function importa() {
    if (!lojaId) return;
    const fila = albuns.filter((a) => marcados.has(a.id) && !a.jaImportado);
    setOcupado(true);
    setLog([]);
    let feitos = 0;
    for (const a of fila) {
      const preco = Number((precos[a.previa.categoria] ?? "").replace(",", "."));
      const { ok, dados } = await chama("/api/importar/produto", {
        lojaId,
        albumUrl: a.url,
        capa: a.capa,
        preco: !semValor && preco > 0 ? preco : null, traduzir,
      });
      feitos++;
      setLog((l) => [`${ok ? "✓" : "✗"} ${a.previa.nome}${ok ? (dados.capaAchada === false ? " (atenção: capa não encontrada, confira a foto da frente)" : "") : ": " + dados.erro}`, ...l].slice(0, 200));
      setMsg(`Importando ${feitos} de ${fila.length}...`);
      if (ok) setAlbuns((x) => x.map((y) => (y.id === a.id ? { ...y, jaImportado: true } : y)));
    }
    setMarcados(new Set());
    setOcupado(false);
    setMsg(`Pronto: ${feitos} álbuns processados.`);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Importar do Yupoo</h1>

      {(!temForn || usaForn) && <section className="rounded-2xl border border-[#0a5cff]/30 bg-blue-50/50 p-4 text-sm">
        <p className="font-bold">Não tem fornecedor? Use o nosso.</p>
        <p className="mt-1 text-zinc-600">Importa as camisas de time dos principais clubes do fornecedor parceiro da Catalogol.</p>
        <a href={FORNECEDOR_URL} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all font-semibold text-[#0a5cff] underline">{FORNECEDOR_URL}</a>
        <button type="button" onClick={usarFornecedor} disabled={fase === "importando"} className="p-btn-primario mt-3 rounded-xl px-4 py-2 font-semibold disabled:opacity-50">
          {usaForn ? "Fornecedor selecionado ✓" : "Usar o nosso fornecedor"}
        </button>
        {usaForn && <p className="mt-2 text-zinc-600">Link preenchido abaixo. Clique em <b>Puxar todos os produtos</b>: só entram clubes de Brasileirão, Premier League, La Liga, Serie A, Bundesliga, Ligue 1 e Liga Portugal (até {limite} produtos na primeira importação; depois você atualiza com os lançamentos).</p>}
      </section>}

      <div className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link do Yupoo (https://...yupoo.com/albums)" className="flex-1 rounded border p-3" />
        <button disabled={!url || !lojaId || ocupado} onClick={() => carrega(1)} className="p-btn-primario rounded-xl px-5 font-semibold disabled:opacity-50">
          Carregar
        </button>
        <button disabled={!url || !lojaId || fase === "lendo" || fase === "importando" || ocupado} onClick={varreTudo} className="rounded bg-emerald-700 px-4 font-semibold text-white disabled:opacity-50">
          Puxar todos os produtos
        </button>
      </div>
      <fieldset disabled={fase === "importando"} className="rounded-2xl border border-zinc-200/80 bg-white p-4 text-sm shadow-sm">
        <legend className="px-1 font-semibold">Nomes dos produtos</legend>
        <label className="flex cursor-pointer items-start gap-2 py-1">
          <input type="radio" name="traduz" checked={traduzir} onChange={() => setTraduzir(true)} className="mt-1" />
          <span><b>Traduzir para português</b> <span className="text-zinc-500">(recomendado). Ex.: “2627 FC Barcelona Training Suit” vira “Barcelona Agasalho 26/27”.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 py-1">
          <input type="radio" name="traduz" checked={!traduzir} onChange={() => setTraduzir(false)} className="mt-1" />
          <span><b>Manter em inglês</b> <span className="text-zinc-500">(exatamente como está no fornecedor).</span></span>
        </label>
      </fieldset>
      <fieldset disabled={fase === "importando"} className="rounded-2xl border border-zinc-200/80 bg-white p-4 text-sm shadow-sm">
        <legend className="px-1 font-semibold">O que você quer puxar?</legend>
        <label className="flex cursor-pointer items-start gap-2 py-1">
          <input type="radio" name="escopo" checked={escopo === "esportivo"} onChange={() => setEscopo("esportivo")} className="mt-1" />
          <span><b>Só artigos esportivos</b> <span className="text-zinc-500">(camisas, kits, retrô, agasalhos de time). Deixa de fora shorts casuais, calças, moletons e afins.</span></span>
        </label>
        <label className="flex cursor-pointer items-start gap-2 py-1">
          <input type="radio" name="escopo" checked={escopo === "tudo"} onChange={() => setEscopo("tudo")} className="mt-1" />
          <span><b>Exatamente tudo</b> <span className="text-zinc-500">(todo o catálogo do fornecedor, sem filtro).</span></span>
        </label>
      </fieldset>

      {usaForn && (
        <label className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-200/80 bg-white p-4 text-sm shadow-sm">
          <span className="flex items-center gap-2"><input type="checkbox" checked={principais} onChange={(e) => setPrincipais(e.target.checked)} /> <b>Só principais clubes</b></span>
          <span className="ml-auto flex items-center gap-2">Primeira importação: até <input type="number" min={1} value={limite} onChange={(e) => setLimite(Number(e.target.value) || 1)} className="w-24 rounded border p-1.5" /></span>
        </label>
      )}

      {msg && <p className="text-sm text-zinc-700">{msg}</p>}

      {(fase === "lendo" || fase === "importando") && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-sm text-zinc-900">
          {fase === "importando" && (
            <div className="mb-2">
              <div className="mb-1 flex justify-between font-medium">
                <span>Importando {progresso.feitos + progresso.falhas} de {progresso.total}</span>
                <span>{progresso.falhas > 0 ? `${progresso.falhas} com erro` : ""}</span>
              </div>
              <div className="h-2 overflow-hidden rounded bg-blue-100">
                <div className="h-full bg-emerald-600 transition-all" style={{ width: `${progresso.total ? ((progresso.feitos + progresso.falhas) / progresso.total) * 100 : 0}%` }} />
              </div>
              <p className="mt-2 text-xs">Deixe esta aba aberta até terminar.</p>
            </div>
          )}
          <button onClick={() => (parar.current = true)} className="rounded border border-zinc-300 px-3 py-1.5 font-semibold">Parar</button>
        </div>
      )}

      {fase === "pronto" && todos && todos.some((a) => !a.jaImportado && entra(a)) && (
        <section className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4">
          <p className="text-sm text-zinc-900">
            Vou importar <b>{Math.min(todos.filter((a) => !a.jaImportado && entra(a)).length, principais ? limite : Infinity)} produtos novos</b> com todas as fotos (a foto da frente vai de capa). Se quiser, já defina o preço por categoria; senão deixe vazio e ajuste depois em <b>Alterar valores</b>.
          </p>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={semValor} onChange={(e) => setSemValor(e.target.checked)} />
            Importar sem valor (o catálogo mostra “Consulte”)
          </label>
          {!semValor && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {categorias.map((c) => (
              <label key={c} className="text-sm">
                {c} <span className="text-xs text-zinc-500">({todos.filter((a) => a.previa.categoria === c && !a.jaImportado && entra(a)).length})</span>
                <input inputMode="decimal" value={precos[c] ?? ""} onChange={(e) => setPrecos({ ...precos, [c]: e.target.value })} placeholder="0,00" className="mt-1 w-full rounded border bg-white p-2" />
              </label>
            ))}
          </div>}
          <button onClick={importaTodos} className="p-btn-primario rounded-xl px-5 py-3 font-semibold">
            Importar {Math.min(todos.filter((a) => !a.jaImportado && entra(a)).length, principais ? limite : Infinity)} produtos agora
          </button>
        </section>
      )}

      {albuns.length > 0 && (
        <>
          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm">
            <h2 className="mb-2 font-semibold">Valor dos produtos</h2>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={semValor} onChange={(e) => setSemValor(e.target.checked)} />
              Importar sem valor (o catálogo mostra “Consulte”)
            </label>
            {!semValor && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {categorias.map((c) => (
                <label key={c} className="text-sm">
                  {c}
                  <input
                    inputMode="decimal"
                    value={precos[c] ?? ""}
                    onChange={(e) => setPrecos({ ...precos, [c]: e.target.value })}
                    placeholder="0,00"
                    className="mt-1 w-full rounded-xl border border-zinc-300 p-2"
                  />
                </label>
              ))}
            </div>}
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={marcaNovos} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm">Marcar todos os novos</button>
            <button disabled={ocupado || marcados.size === 0} onClick={importa} className="p-btn-primario rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Importar {marcados.size} selecionados
            </button>
            <span className="ml-auto flex gap-2 text-sm">
              <button disabled={pagina <= 1 || ocupado} onClick={() => carrega(pagina - 1)} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-40">Anterior</button>
              <span className="py-2">Página {pagina}</span>
              <button disabled={!temMais || ocupado} onClick={() => carrega(pagina + 1)} className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-40">Próxima</button>
            </span>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {albuns.map((a) => (
              <li key={a.id} className={`rounded-xl border border-zinc-200 bg-white p-2 text-xs ${a.jaImportado ? "opacity-50" : ""}`}>
                <label className="block cursor-pointer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {a.capa && <img src={a.capa} alt="" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = "none")} className="mb-2 aspect-square w-full rounded object-cover" />}
                  <input type="checkbox" disabled={a.jaImportado} checked={marcados.has(a.id)} onChange={() => alterna(a.id)} className="mr-1" />
                  {a.previa.nome}
                  <span className="block text-zinc-500">{a.previa.categoria}{a.jaImportado ? " · já importado" : ""}</span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}

      {log.length > 0 && (
        <pre className="max-h-64 overflow-auto rounded-xl bg-zinc-100 p-3 text-xs">{log.join("\n")}</pre>
      )}
    </div>
  );
}
