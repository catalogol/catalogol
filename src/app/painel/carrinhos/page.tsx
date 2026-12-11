"use client";
import { useCallback, useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { useMsg } from "../Aviso";
import { btn, btnPreto, card, Selo, Titulo } from "../ui";

type Item = { id?: string; nome: string; tamanho?: string; qtd: number; preco: number | null };
type Cart = {
  visitante: string;
  itens: Item[];
  total: number | null;
  atualizado_em: string;
  nome: string | null;
  whatsapp: string | null;
  email: string | null;
  abordado_em: string | null;
};

const HORA = 3600e3;
const idade = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 60) return `há ${m} min`;
  if (m < 1440) return `há ${Math.round(m / 60)} h`;
  const d = Math.round(m / 1440);
  return `há ${d} dia${d > 1 ? "s" : ""}`;
};
const telBonito = (t: string) => {
  const d = t.replace(/^55(?=\d{10,11}$)/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : t;
};
const comDdi = (t: string) => (t.length <= 11 ? `55${t}` : t);

export default function Carrinhos() {
  const { loja, db } = useLoja();
  const [, setMsg] = useMsg();
  const [lista, setLista] = useState<Cart[] | null>(null);
  const [filtro, setFiltro] = useState<"pendentes" | "todos">("pendentes");

  const carrega = useCallback(async () => {
    const desde = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data, error } = await db
      .from("carrinhos")
      .select("visitante,itens,total,atualizado_em,nome,whatsapp,email,abordado_em")
      .eq("loja_id", loja.id)
      .eq("convertido", false)
      .gte("atualizado_em", desde)
      .order("atualizado_em", { ascending: false })
      .limit(300);
    if (error) setMsg("Não consegui carregar os carrinhos.");
    setLista(((data as Cart[] | null) ?? []).filter((c) => Array.isArray(c.itens) && c.itens.length > 0));
  }, [db, loja.id, setMsg]);
  useEffect(() => { void carrega(); }, [carrega]);

  async function marca(c: Cart, desfaz = false) {
    await db.rpc("marca_carrinho_abordado", { p_loja: loja.id, p_visitante: c.visitante, p_desfaz: desfaz });
    await carrega();
  }

  function mensagem(c: Cart) {
    const primeiro = (c.nome ?? "").trim().split(/\s+/)[0];
    const pecas = c.itens.slice(0, 3).map((i) => `${i.qtd > 1 ? `${i.qtd}x ` : ""}${i.nome}${i.tamanho ? ` (${i.tamanho})` : ""}`).join(", ");
    return `Oi${primeiro ? `, ${primeiro}` : ""}! Tudo bem? Aqui é da ${loja.nome}. Vi que você separou ${pecas}${c.itens.length > 3 ? " e mais itens" : ""} no nosso site e não finalizou. Ficou alguma dúvida de tamanho, prazo ou pagamento? Posso te ajudar a fechar agora.`;
  }

  if (!lista) return <p className="text-sm text-zinc-500">Carregando…</p>;

  const parados = lista.filter((c) => Date.now() - new Date(c.atualizado_em).getTime() > HORA);
  const comContato = parados.filter((c) => c.whatsapp || c.email);
  const semContato = parados.length - comContato.length;
  const valor = comContato.reduce((s, c) => s + Number(c.total ?? 0), 0);
  const visiveis = comContato.filter((c) => filtro === "todos" || !c.abordado_em);

  return (
    <div className="max-w-3xl space-y-4">
      <Titulo sub="Quem encheu o carrinho, deixou os dados no checkout e não finalizou. Chame antes que esfrie.">Carrinhos abandonados</Titulo>

      <div className="grid grid-cols-3 gap-3">
        <div className={`${card} !p-4`}>
          <div className="text-xs font-semibold text-zinc-500">Para abordar</div>
          <div className="mt-1 text-2xl font-extrabold">{comContato.filter((c) => !c.abordado_em).length}</div>
        </div>
        <div className={`${card} !p-4`}>
          <div className="text-xs font-semibold text-zinc-500">Valor parado</div>
          <div className="mt-1 text-2xl font-extrabold">{brl(valor)}</div>
        </div>
        <div className={`${card} !p-4`}>
          <div className="text-xs font-semibold text-zinc-500">Sem contato</div>
          <div className="mt-1 text-2xl font-extrabold">{semContato}</div>
        </div>
      </div>

      <div className="flex gap-2">
        <button className={filtro === "pendentes" ? btnPreto : btn} onClick={() => setFiltro("pendentes")}>Ainda não chamei</button>
        <button className={filtro === "todos" ? btnPreto : btn} onClick={() => setFiltro("todos")}>Todos</button>
      </div>

      <div className="space-y-3">
        {visiveis.map((c) => {
          const wa = c.whatsapp ? `https://wa.me/${comDdi(c.whatsapp)}?text=${encodeURIComponent(mensagem(c))}` : null;
          return (
            <article key={c.visitante} className={`${card} space-y-3`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-base font-bold">{c.nome || "Cliente sem nome"}</p>
                  <p className="text-sm text-zinc-600">
                    {c.whatsapp ? telBonito(c.whatsapp) : null}
                    {c.whatsapp && c.email ? " · " : null}
                    {c.email}
                  </p>
                  <p className="text-xs text-zinc-400">Mexeu no carrinho {idade(c.atualizado_em)}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-extrabold">{brl(Number(c.total ?? 0))}</p>
                  {c.abordado_em ? <Selo cor="verde">Chamado {idade(c.abordado_em)}</Selo> : <Selo cor="amarelo">Aguardando abordagem</Selo>}
                </div>
              </div>

              <ul className="space-y-1 rounded-xl bg-zinc-50 p-3 text-sm">
                {c.itens.map((i, k) => (
                  <li key={k} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{i.qtd}x {i.nome}{i.tamanho ? ` · tam. ${i.tamanho}` : ""}</span>
                    <span className="shrink-0 text-zinc-600">{i.preco != null ? brl(i.preco * i.qtd) : "sem preço"}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap gap-2">
                {wa && (
                  <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => { if (!c.abordado_em) void marca(c); }} className="rounded-xl bg-[#25d366] px-4 py-2.5 text-sm font-bold text-white">
                    Chamar no WhatsApp
                  </a>
                )}
                {c.email && (
                  <a href={`mailto:${c.email}?subject=${encodeURIComponent(`Seu pedido na ${loja.nome}`)}&body=${encodeURIComponent(mensagem(c))}`} className={btn}>Enviar e-mail</a>
                )}
                {wa && <button className={btn} onClick={() => { void navigator.clipboard?.writeText(mensagem(c)); setMsg("Mensagem copiada."); }}>Copiar mensagem</button>}
                {c.abordado_em ? (
                  <button className={btn} onClick={() => marca(c, true)}>Desmarcar</button>
                ) : (
                  <button className={btn} onClick={() => marca(c)}>Marcar como chamado</button>
                )}
              </div>
            </article>
          );
        })}
        {visiveis.length === 0 && (
          <p className={`${card} text-center text-sm text-zinc-500`}>
            {comContato.length === 0
              ? "Nenhum carrinho com contato por enquanto. O cliente entra aqui quando preenche nome e WhatsApp no checkout e sai sem finalizar."
              : "Todos os carrinhos já foram chamados."}
          </p>
        )}
      </div>

      {semContato > 0 && (
        <p className="text-xs text-zinc-500">{semContato} carrinho{semContato > 1 ? "s" : ""} parado{semContato > 1 ? "s" : ""} sem dados de contato: a pessoa montou o pedido mas não chegou a preencher o checkout. Só aparecem aqui os últimos 30 dias.</p>
      )}
    </div>
  );
}
