"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useMsg } from "../../Aviso";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { leCsvProdutos, type LeituraCsv } from "@/lib/csv/produtos";

export default function ImportarCsv() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [lojaId, setLojaId] = useState<string | null>(null);
  const [leitura, setLeitura] = useState<LeituraCsv | null>(null);
  const [jaTem, setJaTem] = useState<Set<string>>(new Set());
  const [semValor, setSemValor] = useState(false);
  const [msg, setMsg] = useMsg();
  const [fase, setFase] = useState<"parado" | "importando">("parado");
  const [prog, setProg] = useState({ feitos: 0, falhas: 0, total: 0 });
  const [log, setLog] = useState<string[]>([]);
  const parar = useRef(false);
  const [arrasta, setArrasta] = useState(false);
  const [nomeArquivo, setNomeArquivo] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await db.auth.getSession();
      if (!data.session) return router.replace("/entrar");
      const { data: l } = await db.from("lojas").select("id").eq("dono_id", data.session.user.id).maybeSingle();
      if (!l) return router.replace("/painel");
      setLojaId(l.id);
    })();
  }, [db, router]);

  async function chama(caminho: string, corpo: object) {
    const { data: s } = await db.auth.getSession();
    const r = await fetch(caminho, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token ?? ""}` }, body: JSON.stringify(corpo) });
    return { ok: r.ok, dados: await r.json().catch(() => ({ erro: `Erro ${r.status}` })) };
  }

  async function escolheArquivo(f: File | undefined) {
    if (!f || !lojaId) return;
    setNomeArquivo(f.name);
    setMsg("");
    setLeitura(null);
    try {
      const l = leCsvProdutos(await f.text());
      const { dados } = await chama("/api/importar/csv-existentes", { lojaId });
      setJaTem(new Set(dados.ids ?? []));
      setLeitura(l);
      setMsg(`Arquivo ${l.plataforma === "shopify" ? "da Shopify" : "da Nuvemshop"} lido: ${l.produtos.length} produtos.`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Não consegui ler o arquivo.");
    }
  }

  const fila = useMemo(() => (leitura?.produtos ?? []).filter((p) => !jaTem.has(p.idExterno)), [leitura, jaTem]);
  const semFoto = fila.filter((p) => p.fotos.length === 0).length;
  const semPreco = fila.filter((p) => p.preco == null).length;

  async function importa() {
    if (!lojaId || fila.length === 0) return;
    parar.current = false;
    setFase("importando");
    setLog([]);
    let feitos = 0, falhas = 0, i = 0;
    setProg({ feitos: 0, falhas: 0, total: fila.length });
    async function trabalhador() {
      while (!parar.current) {
        const p = fila[i++];
        if (!p) return;
        const { ok, dados } = await chama("/api/importar/csv-produto", {
          lojaId, idExterno: p.idExterno, nome: p.nome, time: p.time, temporada: p.temporada, modelo: p.modelo, categoria: p.categoria,
          tamanhos: p.tamanhos, preco: p.preco, precoAntigo: p.precoAntigo, fotos: p.fotos.slice(0, 12), semValor,
        });
        if (ok) { feitos++; setJaTem((s) => new Set(s).add(p.idExterno)); } else falhas++;
        setProg({ feitos, falhas, total: fila.length });
        setLog((l) => [`${ok ? "✓" : "✗"} ${p.nome}${ok ? (dados.aviso ? ` (${dados.aviso})` : "") : ": " + dados.erro}`, ...l].slice(0, 200));
      }
    }
    await Promise.all([trabalhador(), trabalhador(), trabalhador()]);
    setFase("parado");
    if (parar.current) setMsg(`Importação pausada: ${feitos} produtos importados. É só clicar em importar de novo para continuar.`);
    else if (feitos > 0 && falhas === 0) setMsg(`Pronto! ${feitos} produtos importados com sucesso.`);
    else if (feitos > 0) setMsg(`Pronto! ${feitos} produtos importados. ${falhas} ficaram pendentes, é só clicar em importar de novo.`);
    else setMsg(`Falha ao importar: ${falhas} produtos não entraram. Veja o motivo no registro abaixo.`);
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Importar de CSV (Shopify ou Nuvemshop)</h1>
      <p className="text-sm text-zinc-600">
        Traga seus produtos de outra loja. Na Shopify: Produtos → Exportar. Na Nuvemshop: Produtos → Mais ações → Exportar. Envie o arquivo .csv aqui. Prefere puxar de um fornecedor? Use <Link href="/painel/produtos/importar" className="font-semibold text-[#0a5cff] underline">Importar do Yupoo</Link>.
      </p>

      <label
        onDragOver={(e) => { e.preventDefault(); setArrasta(true); }}
        onDragLeave={() => setArrasta(false)}
        onDrop={(e) => { e.preventDefault(); setArrasta(false); if (lojaId && fase !== "importando") escolheArquivo(e.dataTransfer.files?.[0]); }}
        className={`group flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${arrasta ? "border-[#0a5cff] bg-blue-50" : "border-zinc-300 bg-white hover:border-[#0a5cff] hover:bg-blue-50/40"} ${!lojaId || fase === "importando" ? "pointer-events-none opacity-60" : ""}`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0a5cff] to-[#00b2ff] text-white shadow-lg shadow-blue-500/25 transition group-hover:scale-105">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
        </span>
        <span className="text-base font-bold">{nomeArquivo ?? "Escolher arquivo .csv"}</span>
        <span className="text-sm text-zinc-500">{nomeArquivo ? "Clique para trocar o arquivo" : "ou arraste o arquivo da Shopify ou da Nuvemshop até aqui"}</span>
        <input type="file" accept=".csv,text/csv" disabled={!lojaId || fase === "importando"} onChange={(e) => escolheArquivo(e.target.files?.[0])} className="sr-only" />
      </label>

      {msg && <p className="text-sm text-zinc-700">{msg}</p>}

      {leitura && fase === "parado" && (
        <section className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-sm">
          <p>
            <b>{fila.length} produtos novos</b> para importar{leitura.produtos.length - fila.length > 0 ? ` (${leitura.produtos.length - fila.length} você já tem e serão pulados)` : ""}.
            {semFoto > 0 && <> {semFoto} sem foto no arquivo.</>}
            {semPreco > 0 && <> {semPreco} sem preço (aparecem como “Consulte”).</>}
          </p>
          <label className="flex items-center gap-2 font-medium">
            <input type="checkbox" checked={semValor} onChange={(e) => setSemValor(e.target.checked)} />
            Importar sem valor (o catálogo mostra “Consulte”)
          </label>
          {fila.length > 0 && (
            <ul className="max-h-48 divide-y overflow-auto rounded-xl border bg-white text-xs">
              {fila.slice(0, 30).map((p) => (
                <li key={p.idExterno} className="flex justify-between gap-2 p-2"><span>{p.nome}</span><span className="text-zinc-500">{p.categoria} · {p.preco ? `R$ ${p.preco.toFixed(2).replace(".", ",")}` : "Consulte"} · {p.fotos.length} fotos</span></li>
              ))}
              {fila.length > 30 && <li className="p-2 text-zinc-500">... e mais {fila.length - 30}</li>}
            </ul>
          )}
          <button onClick={importa} disabled={fila.length === 0} className="p-btn-primario rounded-xl px-5 py-3 font-semibold disabled:opacity-50">{prog.falhas > 0 && prog.feitos + prog.falhas > 0 ? `Tentar de novo os ${fila.length} pendentes` : `Importar ${fila.length} produtos agora`}</button>
        </section>
      )}

      {fase === "importando" && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 text-sm">
          <div className="mb-1 flex justify-between font-medium"><span>Importando {prog.feitos + prog.falhas} de {prog.total}</span><span>{prog.falhas > 0 ? `${prog.falhas} com erro` : ""}</span></div>
          <div className="h-2 overflow-hidden rounded bg-blue-100"><div className="h-full bg-emerald-600 transition-all" style={{ width: `${prog.total ? ((prog.feitos + prog.falhas) / prog.total) * 100 : 0}%` }} /></div>
          <p className="mt-2 text-xs">Deixe esta aba aberta até terminar.</p>
          <button onClick={() => (parar.current = true)} className="mt-2 rounded border border-zinc-300 px-3 py-1.5 font-semibold">Parar</button>
        </div>
      )}

      {log.length > 0 && <pre className="max-h-64 overflow-auto rounded-xl bg-zinc-100 p-3 text-xs">{log.join("\n")}</pre>}
    </div>
  );
}
