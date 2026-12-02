"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Album = {
  id: string;
  titulo: string;
  url: string;
  capa: string | null;
  jaImportado: boolean;
  previa: { nome: string; categoria: string };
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
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await db.auth.getSession();
      if (!data.session) return router.replace("/entrar");
      setToken(data.session.access_token);
      const { data: l } = await db.from("lojas").select("id").eq("dono_id", data.session.user.id).maybeSingle();
      if (!l) return router.replace("/painel");
      setLojaId(l.id);
    })();
  }, [db, router]);

  const categorias = useMemo(() => [...new Set(albuns.map((a) => a.previa.categoria))].sort(), [albuns]);

  async function chama(caminho: string, corpo: object) {
    const r = await fetch(caminho, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(corpo),
    });
    return { ok: r.ok, dados: await r.json() };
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

  function alterna(id: string) {
    const n = new Set(marcados);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setMarcados(n);
  }

  function marcaNovos() {
    setMarcados(new Set(albuns.filter((a) => !a.jaImportado).map((a) => a.id)));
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
        preco: preco > 0 ? preco : null,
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
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <Link href="/painel" className="text-sm underline">← Voltar ao painel</Link>
      <h1 className="text-2xl font-bold">Importar do Yupoo</h1>

      <div className="flex gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link do Yupoo (https://...yupoo.com/albums)" className="flex-1 rounded border p-3" />
        <button disabled={!url || !lojaId || ocupado} onClick={() => carrega(1)} className="rounded bg-zinc-900 px-4 font-semibold text-white disabled:opacity-50">
          Carregar
        </button>
      </div>
      {msg && <p className="text-sm text-zinc-700">{msg}</p>}

      {albuns.length > 0 && (
        <>
          <section className="rounded border p-4">
            <h2 className="mb-2 font-semibold">Preço de venda por categoria (R$)</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {categorias.map((c) => (
                <label key={c} className="text-sm">
                  {c}
                  <input
                    inputMode="decimal"
                    value={precos[c] ?? ""}
                    onChange={(e) => setPrecos({ ...precos, [c]: e.target.value })}
                    placeholder="0,00"
                    className="mt-1 w-full rounded border p-2"
                  />
                </label>
              ))}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <button onClick={marcaNovos} className="rounded border px-3 py-2 text-sm">Marcar todos os novos</button>
            <button disabled={ocupado || marcados.size === 0} onClick={importa} className="rounded bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              Importar {marcados.size} selecionados
            </button>
            <span className="ml-auto flex gap-2 text-sm">
              <button disabled={pagina <= 1 || ocupado} onClick={() => carrega(pagina - 1)} className="rounded border px-3 py-2 disabled:opacity-40">Anterior</button>
              <span className="py-2">Página {pagina}</span>
              <button disabled={!temMais || ocupado} onClick={() => carrega(pagina + 1)} className="rounded border px-3 py-2 disabled:opacity-40">Próxima</button>
            </span>
          </div>

          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {albuns.map((a) => (
              <li key={a.id} className={`rounded border p-2 text-xs ${a.jaImportado ? "opacity-50" : ""}`}>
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
        <pre className="max-h-64 overflow-auto rounded bg-zinc-100 p-3 text-xs">{log.join("\n")}</pre>
      )}
    </main>
  );
}
