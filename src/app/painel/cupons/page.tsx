"use client";
import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, campo, card, Selo, Titulo } from "../ui";

type Cupom = { id: string; codigo: string; tipo: "percentual" | "valor" | "frete"; valor: number; minimo: number; inicio: string | null; fim: string | null; limite_usos: number | null; ativo: boolean };
const TIPOS = { percentual: "Porcentagem (%)", valor: "Valor fixo (R$)", frete: "Frete grátis" } as const;
const FORM0 = { codigo: "", tipo: "percentual" as Cupom["tipo"], valor: "", minimo: "", inicio: "", fim: "", limite: "" };

const num = (v: string) => Number(v.replace(/\./g, "").replace(",", "."));
const dia = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("pt-BR") : null);

function resumoDesconto(c: Cupom) {
  if (c.tipo === "frete") return "Frete grátis";
  return c.tipo === "percentual" ? `${Number(c.valor).toLocaleString("pt-BR")}% de desconto` : `${brl(Number(c.valor))} de desconto`;
}
function situacao(c: Cupom, usos: number): { rotulo: string; cor: "verde" | "cinza" | "amarelo" | "vermelho" } {
  const agora = Date.now();
  if (!c.ativo) return { rotulo: "Pausado", cor: "cinza" };
  if (c.fim && new Date(c.fim).getTime() < agora) return { rotulo: "Expirado", cor: "vermelho" };
  if (c.inicio && new Date(c.inicio).getTime() > agora) return { rotulo: "Agendado", cor: "amarelo" };
  if (c.limite_usos != null && usos >= c.limite_usos) return { rotulo: "Esgotado", cor: "vermelho" };
  return { rotulo: "Ativo", cor: "verde" };
}

export default function Cupons() {
  const { loja, db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [lista, setLista] = useState<Cupom[]>([]);
  const [usos, setUsos] = useState<Record<string, number>>({});
  const [carregou, setCarregou] = useState(false);
  const [f, setF] = useState(FORM0);
  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [semTabela, setSemTabela] = useState(false);

  const carrega = useCallback(async () => {
    const { data, error } = await db.from("cupons").select("*").eq("loja_id", loja.id).order("criado_em", { ascending: false });
    if (error) setSemTabela(true);
    setLista((data as Cupom[]) ?? []);
    const { data: ped } = await db.from("pedidos").select("cupom_codigo,status").eq("loja_id", loja.id).not("cupom_codigo", "is", null);
    const mapa: Record<string, number> = {};
    for (const p of (ped as { cupom_codigo: string; status: string }[]) ?? []) if (!["cancelado", "perdido"].includes(p.status)) mapa[p.cupom_codigo] = (mapa[p.cupom_codigo] ?? 0) + 1;
    setUsos(mapa);
    setCarregou(true);
  }, [db, loja.id]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function cria(e: React.FormEvent) {
    e.preventDefault();
    const codigo = f.codigo.trim().toUpperCase().replace(/\s+/g, "");
    if (codigo.length < 3) return setMsg("Escolha um código com pelo menos 3 letras ou números.");
    const valor = f.tipo === "frete" ? 0 : num(f.valor);
    if (f.tipo !== "frete" && !(valor > 0)) return setMsg("Informe o valor do desconto.");
    if (f.tipo === "percentual" && valor > 100) return setMsg("A porcentagem não pode passar de 100.");
    if (f.inicio && f.fim && f.fim < f.inicio) return setMsg("O fim não pode ser antes do início.");
    setSalvando(true);
    const { error } = await db.from("cupons").insert({
      loja_id: loja.id, codigo, tipo: f.tipo, valor, minimo: f.minimo ? num(f.minimo) : 0,
      inicio: f.inicio ? new Date(`${f.inicio}T00:00:00-03:00`).toISOString() : null,
      fim: f.fim ? new Date(`${f.fim}T23:59:59-03:00`).toISOString() : null,
      limite_usos: f.limite ? Math.max(1, Math.floor(num(f.limite))) : null,
    });
    setSalvando(false);
    if (error) return setMsg(error.code === "23505" ? "Já existe um cupom com esse código." : `Não consegui salvar: ${error.message}`);
    setF(FORM0);
    setAberto(false);
    setMsg("Cupom criado e já disponível no catálogo.");
    carrega();
  }
  async function alterna(c: Cupom) {
    setLista((l) => l.map((x) => (x.id === c.id ? { ...x, ativo: !c.ativo } : x)));
    await db.from("cupons").update({ ativo: !c.ativo }).eq("id", c.id);
  }
  async function apaga(c: Cupom) {
    if (!confirm(`Apagar o cupom ${c.codigo}? Pedidos que já usaram continuam no histórico.`)) return;
    setLista((l) => l.filter((x) => x.id !== c.id));
    await db.from("cupons").delete().eq("id", c.id);
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Titulo>Cupons de desconto</Titulo>
        <button className={btnPreto} onClick={() => setAberto((v) => !v)}>{aberto ? "Fechar" : "Criar cupom"}</button>
      </div>
      <p className="text-sm text-zinc-500">O cliente digita o código no carrinho e o desconto é aplicado na hora, inclusive no pagamento por Pix e cartão.</p>
      {semTabela && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Para usar cupons, falta rodar a migração <b>migracao-frete-cupons.sql</b> no Supabase.</p>}

      {aberto && (
        <form onSubmit={cria} className={`${card} space-y-4`}>
          <h2 className="font-semibold">Novo cupom</h2>
          <label className="block text-sm">Código do cupom
            <input className={`${campo} mt-1 uppercase`} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value })} placeholder="BEMVINDO10" autoCapitalize="characters" />
            <span className="mt-1 block text-xs text-zinc-500">É o que o cliente vai digitar. Não diferencia maiúsculas de minúsculas.</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">Tipo de desconto
              <select className={`${campo} mt-1`} value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value as Cupom["tipo"] })}>
                {Object.entries(TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            {f.tipo !== "frete" && (
              <label className="block text-sm">{f.tipo === "percentual" ? "Porcentagem" : "Valor do desconto (R$)"}
                <input className={`${campo} mt-1`} inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} placeholder={f.tipo === "percentual" ? "10" : "20,00"} />
              </label>
            )}
          </div>
          {f.tipo === "frete" && <p className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-600">O frete grátis vale para a opção de entrega mais barata. As outras continuam com o preço normal.</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">Pedido mínimo (R$, opcional)
              <input className={`${campo} mt-1`} inputMode="decimal" value={f.minimo} onChange={(e) => setF({ ...f, minimo: e.target.value })} placeholder="200,00" />
            </label>
            <label className="block text-sm">Limite de usos (opcional)
              <input className={`${campo} mt-1`} inputMode="numeric" value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} placeholder="Sem limite" />
            </label>
            <label className="block text-sm">Começa em (opcional)
              <input type="date" className={`${campo} mt-1`} value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} />
            </label>
            <label className="block text-sm">Termina em (opcional)
              <input type="date" className={`${campo} mt-1`} value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} />
            </label>
          </div>
          <button disabled={salvando} className={btnPreto}>{salvando ? "Salvando..." : "Salvar cupom"}</button>
        </form>
      )}

      <div className={`${card} !p-0 overflow-hidden`}>
        {carregou && lista.length === 0 && <p className="p-6 text-sm text-zinc-500">Nenhum cupom ainda. Crie o primeiro, por exemplo <b>BEMVINDO10</b> com 10% de desconto.</p>}
        <ul className="divide-y divide-zinc-100">
          {lista.map((c) => {
            const s = situacao(c, usos[c.codigo] ?? 0);
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-base font-bold tracking-wide">{c.codigo}</span><Selo cor={s.cor}>{s.rotulo}</Selo></p>
                  <p className="mt-0.5 text-zinc-600">{resumoDesconto(c)}{Number(c.minimo) > 0 ? ` · pedido mínimo ${brl(Number(c.minimo))}` : ""}</p>
                  <p className="text-xs text-zinc-400">
                    {usos[c.codigo] ?? 0} {(usos[c.codigo] ?? 0) === 1 ? "uso" : "usos"}{c.limite_usos != null ? ` de ${c.limite_usos}` : ""}
                    {c.inicio || c.fim ? ` · ${c.inicio ? `de ${dia(c.inicio)} ` : ""}${c.fim ? `até ${dia(c.fim)}` : ""}` : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button className={btn} onClick={() => alterna(c)}>{c.ativo ? "Pausar" : "Ativar"}</button>
                  <button className={`${btn} text-red-700`} onClick={() => apaga(c)}>Apagar</button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {msg && <span className="sr-only">{msg}</span>}
    </div>
  );
}
