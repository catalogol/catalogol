"use client";
import { useEffect, useState } from "react";
import { useLoja } from "../../LojaContext";
import { useMsg } from "../../Aviso";
import { btn, btnPreto, campo, card, Titulo } from "../../ui";
import { MEDIDAS_PADRAO, lerMedidas, type Medidas } from "@/lib/medidas";

export default function TamanhosEMedidas() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [m, setM] = useState<Medidas>(MEDIDAS_PADRAO);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    db.from("lojas").select("medidas").eq("id", loja.id).maybeSingle().then(({ data }: { data: { medidas?: unknown } | null }) => {
      const x = lerMedidas(data?.medidas);
      if (x) setM(x);
    });
  }, [db, loja.id]);

  const setTam = (i: number, v: string) => setM((s) => ({ ...s, tamanhos: s.tamanhos.map((t, k) => (k === i ? v : t)) }));
  const setVal = (l: number, c: number, v: string) => setM((s) => ({ ...s, linhas: s.linhas.map((x, k) => (k === l ? { ...x, valores: x.valores.map((y, j) => (j === c ? v : y)) } : x)) }));
  const addTam = () => setM((s) => (s.tamanhos.length >= 12 ? s : { ...s, tamanhos: [...s.tamanhos, ""], linhas: s.linhas.map((l) => ({ ...l, valores: [...l.valores, ""] })) }));
  const rmTam = (i: number) => setM((s) => ({ ...s, tamanhos: s.tamanhos.filter((_, k) => k !== i), linhas: s.linhas.map((l) => ({ ...l, valores: l.valores.filter((_, k) => k !== i) })) }));
  const addLinha = () => setM((s) => (s.linhas.length >= 15 ? s : { ...s, linhas: [...s.linhas, { nome: "", valores: s.tamanhos.map(() => "") }] }));
  const rmLinha = (i: number) => setM((s) => ({ ...s, linhas: s.linhas.filter((_, k) => k !== i) }));

  async function salva() {
    setSalvando(true);
    const limpo = lerMedidas(m);
    const { error } = await db.from("lojas").update({ medidas: limpo }).eq("id", loja.id);
    setSalvando(false);
    setMsg(error ? "Não consegui salvar as medidas." : limpo ? "Tabela de medidas salva! Já aparece nos produtos." : "Tabela removida dos produtos.");
  }

  return (
    <div className="max-w-4xl space-y-5">
      <Titulo sub="Coloque as medidas exatas das suas peças. A tabela aparece em todos os produtos da loja, para o cliente escolher o tamanho certo.">Tamanhos e Medidas</Titulo>
      <section className={`${card} space-y-4`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr>
                <th className="w-48 px-1 pb-2 text-left text-xs font-semibold text-zinc-500">Medida</th>
                {m.tamanhos.map((t, i) => (
                  <th key={i} className="px-1 pb-2">
                    <div className="flex items-center gap-1"><input className={`${campo} text-center font-bold`} value={t} placeholder="Tam." onChange={(e) => setTam(i, e.target.value)} />
                      {m.tamanhos.length > 1 && <button type="button" onClick={() => rmTam(i)} aria-label="Remover tamanho" className="text-zinc-400 hover:text-rose-600">×</button>}</div>
                  </th>
                ))}
                <th />
              </tr>
            </thead>
            <tbody>
              {m.linhas.map((l, li) => (
                <tr key={li}>
                  <td className="px-1 py-1"><input className={campo} value={l.nome} placeholder="Ex.: Largura (cm)" onChange={(e) => setM((s) => ({ ...s, linhas: s.linhas.map((x, k) => (k === li ? { ...x, nome: e.target.value } : x)) }))} /></td>
                  {l.valores.map((v, ci) => (<td key={ci} className="px-1 py-1"><input className={`${campo} text-center`} value={v} inputMode="decimal" onChange={(e) => setVal(li, ci, e.target.value)} /></td>))}
                  <td className="px-1"><button type="button" onClick={() => rmLinha(li)} aria-label="Remover medida" className="text-zinc-400 hover:text-rose-600">×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={addLinha} className={btn}>+ Medida (ex.: Manga)</button>
          <button type="button" onClick={addTam} className={btn}>+ Tamanho</button>
        </div>
        <label className="block text-sm font-semibold">Observação (opcional)
          <textarea className={`${campo} mt-1 font-normal`} rows={2} maxLength={400} placeholder="Ex.: Medidas tiradas com a peça esticada. Pode haver variação de 1 a 2 cm." value={m.obs} onChange={(e) => setM((s) => ({ ...s, obs: e.target.value }))} />
        </label>
        <button onClick={salva} disabled={salvando} className={btnPreto}>{salvando ? "Salvando..." : "Salvar tabela de medidas"}</button>
        <p className="text-xs text-zinc-500">Esvazie todos os campos e salve se quiser esconder a tabela dos produtos.</p>
      </section>
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
