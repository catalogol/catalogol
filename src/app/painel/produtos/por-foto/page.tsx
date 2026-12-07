"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMsg } from "../../Aviso";
import { useLoja } from "../../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../../ui";
import { DESCRICAO_PADRAO } from "@/lib/cadastro-foto";
import { brl } from "@/lib/format";

type Linha = {
  id: number;
  nomeArquivo: string;
  previa: string;
  estado: "fila" | "lendo" | "ok" | "revisar" | "erro";
  produtoId?: string;
  nome?: string;
  preco?: number;
  erro?: string;
};

/** Reduz a foto no navegador (a Vercel só aceita ~4 MB por envio) e devolve um JPEG. */
async function reduz(f: File): Promise<File> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => falha(new Error("Não consegui abrir esta foto. Use JPG, PNG ou WebP."));
      i.src = url;
    });
    const k = Math.min(1, 1800 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    const x = c.getContext("2d")!;
    x.fillStyle = "#fff";
    x.fillRect(0, 0, c.width, c.height);
    x.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) throw new Error("Não consegui preparar a foto.");
    return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function CadastroPorFoto() {
  const { loja, db } = useLoja();
  const [preco, setPreco] = useState("");
  const [tamanhos, setTamanhos] = useState("P, M, G, GG");
  const [descricao, setDescricao] = useState(DESCRICAO_PADRAO);
  const [salvo, setSalvo] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [msg, setMsg] = useMsg();
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [arrasta, setArrasta] = useState(false);
  const [rodando, setRodando] = useState(false);
  const contador = useRef(0);

  useEffect(() => {
    db.from("lojas").select("cadastro_preco,cadastro_descricao,cadastro_tamanhos").eq("id", loja.id).maybeSingle().then((r: { data: unknown }) => {
      const d = r.data as { cadastro_preco: number | null; cadastro_descricao: string | null; cadastro_tamanhos: string | null } | null;
      if (d?.cadastro_preco) {
        setPreco(String(d.cadastro_preco).replace(".", ","));
        setSalvo(true);
      }
      if (d?.cadastro_descricao) setDescricao(d.cadastro_descricao);
      if (d?.cadastro_tamanhos) setTamanhos(d.cadastro_tamanhos);
      setPronto(true);
    });
  }, [db, loja.id]);

  const valor = Number(preco.replace(",", "."));
  const precoOk = Number.isFinite(valor) && valor > 0;

  async function salva() {
    if (!precoOk) return setMsg("Digite o preço padrão, por exemplo 149,90.");
    const { error } = await db
      .from("lojas")
      .update({ cadastro_preco: valor, cadastro_descricao: descricao.trim() === DESCRICAO_PADRAO ? null : descricao.trim() || null, cadastro_tamanhos: tamanhos.trim() || null })
      .eq("id", loja.id);
    if (error) return setMsg(error.message);
    setSalvo(true);
    setMsg("Padrões salvos. Já pode enviar as fotos.");
  }

  async function processa(lista: Linha[], arquivos: Map<number, File>) {
    setRodando(true);
    const { data: s } = await db.auth.getSession();
    const token = s.session?.access_token ?? "";
    let i = 0;
    const muda = (id: number, parte: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, ...parte } : l)));
    async function trabalhador() {
      while (i < lista.length) {
        const l = lista[i++];
        muda(l.id, { estado: "lendo", erro: undefined });
        try {
          const f = await reduz(arquivos.get(l.id)!);
          const fd = new FormData();
          fd.append("arquivo", f);
          const r = await fetch("/api/produtos/por-foto", { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: fd });
          const d = await r.json().catch(() => ({ erro: `Erro ${r.status}` }));
          if (!r.ok) muda(l.id, { estado: "erro", erro: d.erro ?? "Falha ao cadastrar." });
          else muda(l.id, { estado: d.revisar ? "revisar" : "ok", produtoId: d.produtoId, nome: d.nome, preco: d.preco });
        } catch (e) {
          muda(l.id, { estado: "erro", erro: e instanceof Error ? e.message : "Falha ao cadastrar." });
        }
      }
    }
    await Promise.all([trabalhador(), trabalhador()]);
    setRodando(false);
  }

  const guarda = useRef(new Map<number, File>());
  function recebe(fs: FileList | File[] | null | undefined) {
    if (!fs || !pronto) return;
    if (!salvo) return setMsg("Antes, salve o preço padrão acima.");
    const novas: Linha[] = [];
    for (const f of Array.from(fs).slice(0, 30)) {
      if (!f.type.startsWith("image/")) continue;
      const id = ++contador.current;
      guarda.current.set(id, f);
      novas.push({ id, nomeArquivo: f.name, previa: URL.createObjectURL(f), estado: "fila" });
    }
    if (novas.length === 0) return setMsg("Envie imagens (JPG, PNG ou WebP).");
    setLinhas((ls) => [...novas, ...ls]);
    setMsg("");
    processa(novas, guarda.current);
  }

  function tentaDeNovo() {
    const falhas = linhas.filter((l) => l.estado === "erro");
    if (falhas.length) processa(falhas, guarda.current);
  }

  const ok = linhas.filter((l) => l.estado === "ok").length;
  const revisar = linhas.filter((l) => l.estado === "revisar").length;
  const falhas = linhas.filter((l) => l.estado === "erro").length;

  return (
    <div className="space-y-5">
      <Titulo sub="Envie a foto da camisa. A IA identifica o time, a temporada e o modelo, e o produto é criado já com nome, preço e descrição.">Cadastrar por foto</Titulo>

      <section className={`${card} space-y-4`}>
        <h2 className="font-bold">Padrões de cadastro</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Preço padrão (R$)
            <input className={`${campo} mt-1`} inputMode="decimal" value={preco} onChange={(e) => { setPreco(e.target.value); setSalvo(false); }} placeholder="149,90" />
          </label>
          <label className="text-sm font-medium">
            Tamanhos
            <input className={`${campo} mt-1`} value={tamanhos} onChange={(e) => { setTamanhos(e.target.value); setSalvo(false); }} placeholder="P, M, G, GG" />
          </label>
        </div>
        <label className="block text-sm font-medium">
          Descrição padrão
          <textarea rows={3} className={`${campo} mt-1`} value={descricao} onChange={(e) => { setDescricao(e.target.value); setSalvo(false); }} />
          <span className="mt-1 block text-xs font-normal text-zinc-500">Use {"{nome}"}, {"{time}"} e {"{temporada}"} para o texto se ajustar a cada camisa. Depois você pode editar qualquer produto.</span>
        </label>
        <button onClick={salva} disabled={!pronto || !precoOk} className={btnPreto}>{salvo ? "Padrões salvos" : "Salvar padrões"}</button>
      </section>

      <label
        onDragOver={(e) => { e.preventDefault(); setArrasta(true); }}
        onDragLeave={() => setArrasta(false)}
        onDrop={(e) => { e.preventDefault(); setArrasta(false); recebe(e.dataTransfer.files); }}
        className={`group flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-10 text-center transition ${arrasta ? "border-[#0a5cff] bg-blue-50" : "border-zinc-300 bg-white hover:border-[#0a5cff] hover:bg-blue-50/40"} ${!salvo ? "opacity-60" : ""}`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0a5cff] to-[#00b2ff] text-white shadow-lg shadow-blue-500/25 transition group-hover:scale-105">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" /></svg>
        </span>
        <span className="text-base font-bold">Enviar fotos das camisas</span>
        <span className="text-sm text-zinc-500">Tire a foto agora ou escolha da galeria. Pode mandar várias de uma vez (até 30). Uma camisa por foto.</span>
        <input type="file" accept="image/*" multiple disabled={!salvo} onChange={(e) => { recebe(e.target.files); e.target.value = ""; }} className="sr-only" />
      </label>

      {msg && <p className="text-sm text-zinc-700">{msg}</p>}

      {linhas.length > 0 && (
        <section className={`${card} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="font-medium">
              {rodando ? "Cadastrando..." : "Pronto."} {ok} cadastradas{revisar > 0 ? `, ${revisar} para revisar` : ""}{falhas > 0 ? `, ${falhas} com problema` : ""}.
            </p>
            {falhas > 0 && !rodando && <button onClick={tentaDeNovo} className="rounded-xl border border-zinc-300 px-3 py-1.5 text-sm font-semibold">Tentar de novo as {falhas} com problema</button>}
          </div>
          <ul className="divide-y">
            {linhas.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.previa} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold">{l.nome ?? l.nomeArquivo}</p>
                  <p className="truncate text-xs text-zinc-500">
                    {l.estado === "fila" && "Na fila"}
                    {l.estado === "lendo" && "Identificando a camisa..."}
                    {l.estado === "ok" && `Cadastrada por ${brl(l.preco ?? 0)}`}
                    {l.estado === "revisar" && "Não consegui identificar o time. Ficou oculta até você revisar."}
                    {l.estado === "erro" && l.erro}
                  </p>
                </div>
                {l.estado === "ok" && <Selo cor="verde">Cadastrada</Selo>}
                {l.estado === "revisar" && <Selo cor="amarelo">Revisar</Selo>}
                {l.estado === "erro" && <Selo cor="vermelho">Problema</Selo>}
                {l.produtoId && <Link href={`/painel/produtos/${l.produtoId}`} className="text-sm font-semibold text-[#0a5cff] underline">Editar</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
