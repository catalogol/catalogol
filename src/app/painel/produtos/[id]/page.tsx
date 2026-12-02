"use client";
import Link from "next/link";
import { use, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { enviaImagem } from "@/lib/imagem";
import { useLoja } from "../../LojaContext";
import { btn, btnPreto, campo, card, Titulo } from "../../ui";

type Foto = { id: string; url: string; ordem: number };
type Form = { nome: string; time_nome: string; temporada: string; modelo: string; categoria: string; tamanhos: string; preco: string; preco_antigo: string; descricao: string; ativo: boolean };
const VAZIO: Form = { nome: "", time_nome: "", temporada: "", modelo: "", categoria: "", tamanhos: "", preco: "", preco_antigo: "", descricao: "", ativo: true };
const CATEGORIAS = ["Torcedor", "Jogador", "Feminino", "Infantil", "Retrô", "Treino", "Agasalho", "Seleções"];

export default function EditaProduto({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const novo = id === "novo";
  const { loja, db } = useLoja();
  const router = useRouter();
  const [f, setF] = useState<Form>(VAZIO);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [existe, setExiste] = useState(novo);
  const [outras, setOutras] = useState<string[]>([]);

  const carrega = useCallback(async () => {
    const [{ data: cats }] = await Promise.all([db.from("produtos").select("categoria").eq("loja_id", loja.id).not("categoria", "is", null).limit(2000)]);
    setOutras([...new Set(((cats ?? []) as { categoria: string | null }[]).map((c) => c.categoria as string))]);
    if (novo) return;
    const { data } = await db.from("produtos").select("nome,time_nome,temporada,modelo,categoria,tamanhos,preco,preco_antigo,descricao,ativo,produto_fotos(id,url,ordem)").eq("id", id).eq("loja_id", loja.id).maybeSingle();
    if (!data) return setExiste(false);
    const d = data as unknown as Record<string, string | number | boolean | null | Foto[]>;
    setF({ nome: String(d.nome ?? ""), time_nome: String(d.time_nome ?? ""), temporada: String(d.temporada ?? ""), modelo: String(d.modelo ?? ""), categoria: String(d.categoria ?? ""), tamanhos: String(d.tamanhos ?? ""), preco: d.preco == null ? "" : String(d.preco).replace(".", ","), preco_antigo: d.preco_antigo == null ? "" : String(d.preco_antigo).replace(".", ","), descricao: String(d.descricao ?? ""), ativo: !!d.ativo });
    setFotos(([...(d.produto_fotos as Foto[])]).sort((a, b) => a.ordem - b.ordem));
    setExiste(true);
  }, [db, id, loja.id, novo]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    const preco = f.preco.trim() === "" ? null : Number(f.preco.replace(",", "."));
    if (preco != null && !(preco >= 0)) return setMsg("Preço inválido.");
    const antigo = f.preco_antigo.trim() === "" ? null : Number(f.preco_antigo.replace(",", "."));
    if (antigo != null && !(antigo >= 0)) return setMsg("Preço antigo inválido.");
    const campos = { nome: f.nome.trim(), time_nome: f.time_nome.trim() || null, temporada: f.temporada.trim() || null, modelo: f.modelo.trim() || null, categoria: f.categoria.trim() || null, tamanhos: f.tamanhos.trim() || null, preco, preco_antigo: antigo, descricao: f.descricao.trim() || null, ativo: f.ativo };
    setOcupado(true);
    if (novo) {
      const { data, error } = await db.from("produtos").insert({ ...campos, loja_id: loja.id }).select("id").single();
      setOcupado(false);
      if (error) return setMsg(error.message);
      router.replace(`/painel/produtos/${(data as { id: string }).id}`);
      return;
    }
    const { error } = await db.from("produtos").update(campos).eq("id", id).eq("loja_id", loja.id);
    setOcupado(false);
    setMsg(error ? error.message : "Salvo.");
  }

  async function sobe(arquivos: FileList | null) {
    if (!arquivos?.length) return;
    setOcupado(true);
    setMsg("Enviando fotos...");
    try {
      const { data: s } = await db.auth.getSession();
      let ordem = fotos.reduce((m, x) => Math.max(m, x.ordem), -1) + 1;
      for (const arq of Array.from(arquivos)) {
        const url = await enviaImagem("produto", arq, s.session!.access_token, 1600);
        const { error } = await db.from("produto_fotos").insert({ produto_id: id, loja_id: loja.id, url, ordem: ordem++ });
        if (error) throw new Error(error.message);
      }
      setMsg("Fotos enviadas.");
      await carrega();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
    setOcupado(false);
  }

  async function move(i: number, d: -1 | 1) {
    const j = i + d;
    if (j < 0 || j >= fotos.length) return;
    const n = [...fotos];
    [n[i], n[j]] = [n[j], n[i]];
    const re = n.map((x, k) => ({ ...x, ordem: k }));
    setFotos(re);
    await Promise.all(re.map((x) => db.from("produto_fotos").update({ ordem: x.ordem }).eq("id", x.id)));
  }
  async function capa(i: number) {
    const n = [fotos[i], ...fotos.filter((_, k) => k !== i)].map((x, k) => ({ ...x, ordem: k }));
    setFotos(n);
    await Promise.all(n.map((x) => db.from("produto_fotos").update({ ordem: x.ordem }).eq("id", x.id)));
  }
  async function tira(x: Foto) {
    setFotos((l) => l.filter((y) => y.id !== x.id));
    await db.from("produto_fotos").delete().eq("id", x.id);
  }
  async function exclui() {
    if (!confirm("Excluir este produto para sempre?")) return;
    await db.from("produtos").delete().eq("id", id).eq("loja_id", loja.id);
    router.replace("/painel/produtos");
  }

  if (!existe) return <p className="text-sm">Produto não encontrado. <Link href="/painel/produtos" className="underline">Voltar</Link></p>;

  const cats = [...new Set([...CATEGORIAS, ...outras])];

  return (
    <form onSubmit={salva} className="space-y-5">
      <Titulo
        acoes={
          <>
            <Link href="/painel/produtos" className={btn}>← Produtos</Link>
            {!novo && <Link href={`/catalogo/${loja.slug}/produto/${id}`} target="_blank" className={btn}>Ver no catálogo ↗</Link>}
            <button disabled={ocupado} className={btnPreto}>{novo ? "Criar produto" : "Salvar"}</button>
          </>
        }
      >
        {novo ? "Novo produto" : f.nome || "Produto"}
      </Titulo>
      {msg && <p className="rounded-lg bg-white p-3 text-sm shadow-sm">{msg}</p>}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <section className={`${card} space-y-3`}>
            <label className="block text-sm font-medium">Nome
              <input required className={`${campo} mt-1`} value={f.nome} onChange={(e) => set("nome", e.target.value)} placeholder="Ex.: Flamengo 2025/26 Home Torcedor" />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">Time
                <input className={`${campo} mt-1`} value={f.time_nome} onChange={(e) => set("time_nome", e.target.value)} placeholder="Flamengo" />
              </label>
              <label className="block text-sm font-medium">Temporada
                <input className={`${campo} mt-1`} value={f.temporada} onChange={(e) => set("temporada", e.target.value)} placeholder="25/26" />
              </label>
              <label className="block text-sm font-medium">Modelo
                <input className={`${campo} mt-1`} value={f.modelo} onChange={(e) => set("modelo", e.target.value)} placeholder="Home, Away, Third, Treino..." />
              </label>
              <label className="block text-sm font-medium">Categoria
                <input list="cats" className={`${campo} mt-1`} value={f.categoria} onChange={(e) => set("categoria", e.target.value)} placeholder="Torcedor" />
                <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
              </label>
              <label className="block text-sm font-medium sm:col-span-2">Tamanhos
                <input className={`${campo} mt-1`} value={f.tamanhos} onChange={(e) => set("tamanhos", e.target.value)} placeholder="P, M, G, GG, 2GG, 3G, 4G ou S-4XL" />
              </label>
            </div>
          </section>

          <section className={card}>
            <label className="block text-sm font-medium">Descrição (opcional)
              <textarea rows={4} className={`${campo} mt-1`} value={f.descricao} onChange={(e) => set("descricao", e.target.value)} placeholder="Se deixar vazio, o catálogo usa um texto padrão." />
            </label>
          </section>

          <section className={card}>
            <h2 className="mb-3 text-sm font-semibold">Fotos</h2>
            {novo ? (
              <p className="text-sm text-zinc-500">Crie o produto primeiro; depois você adiciona as fotos aqui.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {fotos.map((x, i) => (
                    <div key={x.id} className="space-y-1">
                      <div className="relative aspect-square overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={x.url} alt="" className="h-full w-full object-cover" />
                        {i === 0 && <span className="absolute left-1 top-1 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-white">Capa</span>}
                      </div>
                      <div className="flex justify-between text-xs">
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="px-1 disabled:opacity-30">←</button>
                        {i > 0 && <button type="button" onClick={() => capa(i)} className="underline">Capa</button>}
                        <button type="button" onClick={() => tira(x)} className="text-red-700 underline">Tirar</button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === fotos.length - 1} className="px-1 disabled:opacity-30">→</button>
                      </div>
                    </div>
                  ))}
                </div>
                <label className={`${btn} mt-3 inline-block cursor-pointer`}>
                  Adicionar fotos
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={ocupado} onChange={(e) => { sobe(e.target.files); e.target.value = ""; }} />
                </label>
              </>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section className={`${card} space-y-3`}>
            <label className="block text-sm font-medium">Preço de venda (R$)
              <input className={`${campo} mt-1`} inputMode="decimal" value={f.preco} onChange={(e) => set("preco", e.target.value)} placeholder="129,90" />
            </label>
            <label className="block text-sm font-medium">Preço “de” (riscado, opcional)
              <input className={`${campo} mt-1`} inputMode="decimal" value={f.preco_antigo} onChange={(e) => set("preco_antigo", e.target.value)} placeholder="199,90" />
            </label>
            <p className="text-xs text-zinc-500">Sem preço, o catálogo mostra “Consulte”. Com preço “de” maior que o preço de venda, aparece o selo de desconto.</p>
          </section>
          <section className={card}>
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={f.ativo} onChange={(e) => set("ativo", e.target.checked)} /> No ar (visível no catálogo)
            </label>
          </section>
          {!novo && <button type="button" onClick={exclui} className={`${btn} w-full text-red-700`}>Excluir produto</button>}
        </div>
      </div>
    </form>
  );
}
