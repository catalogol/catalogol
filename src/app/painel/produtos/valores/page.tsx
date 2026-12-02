"use client";
import { useMsg } from "../../Aviso";
import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../../LojaContext";
import { publicaAgora } from "@/lib/revalida";
import { btnPreto, campo, card, Titulo } from "../../ui";

type P = { id: string; categoria: string | null; preco: number | null };
type Linha = { cat: string; qtd: number; min: number | null; max: number | null };

const PRIMEIRAS = ["Torcedor", "Jogador", "Feminino", "Infantil"];

export default function AlterarValores() {
  const { loja, db, recarrega } = useLoja();
  const [persAtiva, setPersAtiva] = useState(false);
  const [persValor, setPersValor] = useState("");
  const [persMsg, setPersMsg] = useState("");
  const [prods, setProds] = useState<P[]>([]);
  const [modo, setModo] = useState<"definir" | "reajuste">("definir");
  const [vals, setVals] = useState<Record<string, string>>({});
  const [antigos, setAntigos] = useState<Record<string, string>>({});
  const [msg, setMsg] = useMsg();
  const [ocupado, setOcupado] = useState(false);

  const carrega = useCallback(async () => {
    const { data } = await db.from("produtos").select("id,categoria,preco").eq("loja_id", loja.id).limit(5000);
    setProds((data as P[]) ?? []);
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  useEffect(() => {
    db.from("lojas").select("personalizacao_ativa,personalizacao_valor").eq("id", loja.id).maybeSingle().then((r: { data: unknown }) => {
      const d = r.data as { personalizacao_ativa: boolean; personalizacao_valor: number } | null;
      if (!d) return;
      setPersAtiva(!!d.personalizacao_ativa);
      setPersValor(Number(d.personalizacao_valor) > 0 ? String(d.personalizacao_valor).replace(".", ",") : "");
    });
  }, [db, loja.id]);

  async function salvaPers(ativa: boolean, valorTxt: string) {
    const v = valorTxt.trim() === "" ? 0 : Number(valorTxt.replace(",", "."));
    if (!Number.isFinite(v) || v < 0) return setPersMsg("Valor inválido.");
    if (ativa && valorTxt.trim() === "") return setPersMsg("Digite o valor da personalização (use 0 se for grátis).");
    const { error } = await db.from("lojas").update({ personalizacao_ativa: ativa, personalizacao_valor: v }).eq("id", loja.id);
    if (error) return setPersMsg(error.message);
    await publicaAgora();
    recarrega();
    setPersMsg(ativa ? "Personalização ativa e já visível no seu catálogo." : "Personalização desativada no catálogo.");
  }

  const SEM = "Sem categoria";
  const mapa = new Map<string, P[]>();
  for (const p of prods) {
    const c = p.categoria?.trim() || SEM;
    mapa.set(c, [...(mapa.get(c) ?? []), p]);
  }
  const ordem = [...mapa.keys()].sort((a, b) => {
    const ia = PRIMEIRAS.findIndex((x) => x.toLowerCase() === a.toLowerCase());
    const ib = PRIMEIRAS.findIndex((x) => x.toLowerCase() === b.toLowerCase());
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });
  const linhas: Linha[] = ordem.map((cat) => {
    const precos = mapa.get(cat)!.map((p) => p.preco).filter((x): x is number => x != null);
    return { cat, qtd: mapa.get(cat)!.length, min: precos.length ? Math.min(...precos) : null, max: precos.length ? Math.max(...precos) : null };
  });

  const descontoPrevia = (l: Linha) => {
    const de = num(antigos[l.cat] ?? "");
    const por = temPreco(l) ? num(vals[l.cat]) : l.min != null && l.min === l.max ? l.min : NaN;
    return Number.isFinite(de) && Number.isFinite(por) && de > por && por > 0 ? Math.round((1 - por / de) * 100) : 0;
  };
  const num = (s: string) => Number(s.replace(",", "."));
  const preenchidas = linhas.filter((l) => (vals[l.cat] ?? "").trim() !== "" || (modo === "definir" && (antigos[l.cat] ?? "").trim() !== ""));
  const temPreco = (l: Linha) => (vals[l.cat] ?? "").trim() !== "";
  const temAntigo = (l: Linha) => modo === "definir" && (antigos[l.cat] ?? "").trim() !== "";

  async function aplica() {
    if (preenchidas.length === 0) return setMsg("Preencha o valor de pelo menos uma categoria.");
    for (const l of preenchidas) {
      if (temPreco(l)) {
        const n = num(vals[l.cat]);
        if (!Number.isFinite(n) || (modo === "definir" && n < 0)) return setMsg(`Valor inválido em ${l.cat}.`);
      }
      if (temAntigo(l)) {
        const a = num(antigos[l.cat]);
        if (!Number.isFinite(a) || a < 0) return setMsg(`Valor "de" inválido em ${l.cat}.`);
      }
    }
    const total = preenchidas.reduce((s, l) => s + l.qtd, 0);
    const resumo = preenchidas
      .map((l) => {
        const partes = [];
        if (temPreco(l)) partes.push(modo === "definir" ? brl(num(vals[l.cat])) : `${num(vals[l.cat]) > 0 ? "+" : ""}${num(vals[l.cat])}%`);
        if (temAntigo(l)) partes.push(num(antigos[l.cat]) === 0 ? "sem preço riscado" : `de ${brl(num(antigos[l.cat]))} (riscado)`);
        return `${l.cat}: ${partes.join(" · ")}`;
      })
      .join("\n");
    if (!confirm(`Alterar o preço de ${total} produto(s)?\n\n${resumo}`)) return;
    setOcupado(true);
    setMsg("Salvando...");
    try {
      for (const l of preenchidas) {
        const n = temPreco(l) ? num(vals[l.cat]) : 0;
        const alvo = mapa.get(l.cat)!;
        if (modo === "definir") {
          const ids = alvo.map((p) => p.id);
          const campos: Record<string, number | null> = {};
          if (temPreco(l)) campos.preco = n;
          if (temAntigo(l)) campos.preco_antigo = num(antigos[l.cat]) === 0 ? null : num(antigos[l.cat]);
          for (let i = 0; i < ids.length; i += 100) {
            const { error } = await db.from("produtos").update(campos).in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
            if (error) throw new Error(error.message);
          }
        } else {
          // agrupa por preço atual: um update por preço diferente
          const grupos = new Map<number, string[]>();
          for (const p of alvo) if (p.preco != null) grupos.set(p.preco, [...(grupos.get(p.preco) ?? []), p.id]);
          for (const [preco, ids] of grupos) {
            const novo = Math.max(0, Math.round(preco * (1 + n / 100) * 100) / 100);
            for (let i = 0; i < ids.length; i += 100) {
              const { error } = await db.from("produtos").update({ preco: novo }).in("id", ids.slice(i, i + 100)).eq("loja_id", loja.id);
              if (error) throw new Error(error.message);
            }
          }
        }
      }
      setVals({});
      setAntigos({});
      await publicaAgora();
      setMsg("Preços atualizados e já visíveis no catálogo.");
      await carrega();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Falha ao salvar.");
    }
    setOcupado(false);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <Titulo>Alterar valores</Titulo>
      <p className="text-sm text-zinc-600">Defina o preço de cada categoria de uma vez. Só as categorias que você preencher serão alteradas. Em “De (riscado)” coloque o valor de simulação: o catálogo mostra o preço riscado e o selo de desconto calculado. Use 0 para remover o riscado.</p>

      <section className={`${card} space-y-3`}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Personalização (nome e número)</h2>
            <p className="text-xs text-zinc-500">Quando ativa, aparece em todas as camisas do catálogo, com o valor adicional abaixo.</p>
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm font-medium">
            <input type="checkbox" className="h-5 w-5" checked={persAtiva} onChange={(e) => { setPersAtiva(e.target.checked); if (!e.target.checked) salvaPers(false, persValor); }} />
            {persAtiva ? "Ativada" : "Desativada"}
          </label>
        </div>
        {persAtiva && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-zinc-600">Valor adicional: +R$</span>
            <input className={`${campo} !w-28 text-right`} inputMode="decimal" placeholder="44,90" value={persValor} onChange={(e) => setPersValor(e.target.value)} onKeyDown={(e) => e.key === "Enter" && salvaPers(true, persValor)} />
            <button className={btnPreto} onClick={() => salvaPers(true, persValor)}>Salvar e publicar</button>
          </div>
        )}
        {persMsg && <p className="text-sm text-zinc-600">{persMsg}</p>}
      </section>

      <div className="inline-flex rounded-lg border border-zinc-300 bg-white p-0.5 text-sm">
        {(["definir", "reajuste"] as const).map((m) => (
          <button key={m} onClick={() => { setModo(m); setVals({}); setAntigos({}); }} className={`rounded-md px-3 py-1.5 font-medium ${modo === m ? "p-btn-primario" : ""}`}>
            {m === "definir" ? "Definir preço" : "Reajustar em %"}
          </button>
        ))}
      </div>

      <section className={`${card} !p-0 overflow-hidden`}>
        {linhas.length === 0 && <p className="p-6 text-sm text-zinc-500">Você ainda não tem produtos.</p>}
        <ul className="divide-y divide-zinc-100">
          {linhas.map((l) => (
            <li key={l.cat} className="flex items-center gap-3 p-3 text-sm">
              <div className="flex-1">
                <p className="font-medium">{l.cat}</p>
                <p className="text-xs text-zinc-500">
                  {l.qtd} produto(s) · {l.min == null ? "sem preço" : l.min === l.max ? `hoje ${brl(l.min)}` : `hoje de ${brl(l.min)} a ${brl(l.max)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-3">
                {modo === "definir" && (
                  <label className="flex items-center gap-1.5 text-xs text-zinc-500">
                    De (riscado)
                    <input className={`${campo} !w-24 text-right`} inputMode="decimal" placeholder="199,90" value={antigos[l.cat] ?? ""} onChange={(e) => setAntigos({ ...antigos, [l.cat]: e.target.value })} />
                  </label>
                )}
                <label className="flex items-center gap-1.5 text-sm text-zinc-500">
                  {modo === "definir" ? "Por R$" : "%"}
                  <input className={`${campo} !w-24 text-right`} inputMode="decimal" placeholder={modo === "definir" ? "129,90" : "10"} value={vals[l.cat] ?? ""} onChange={(e) => setVals({ ...vals, [l.cat]: e.target.value })} />
                </label>
                {modo === "definir" && descontoPrevia(l) > 0 && <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">-{descontoPrevia(l)}% OFF</span>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex items-center gap-3">
        <button className={btnPreto} onClick={aplica} disabled={ocupado || preenchidas.length === 0}>Aplicar valores</button>
        {msg && <span className="text-sm text-zinc-600">{msg}</span>}
      </div>
      {modo === "reajuste" && <p className="text-xs text-zinc-500">Use número negativo para baixar o preço (ex.: -5). Produtos sem preço não são alterados.</p>}
    </div>
  );
}
