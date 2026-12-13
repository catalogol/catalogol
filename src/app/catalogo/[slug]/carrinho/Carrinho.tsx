"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { rastreia } from "@/lib/pixel";
import { useEffect, useRef, useState } from "react";
import { brl, whatsappInternacional } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/browser";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";
import { idVisitante } from "@/lib/visitante";
import ErroWhats from "../_c/ErroWhats";
import DesfazerRemocao from "../_c/DesfazerRemocao";

type OpcaoFrete = { id: string; nome: string; empresa: string; preco: number; prazo: number | null };
type Resumo = { subtotal: number | null; desconto: number; opcoes: OpcaoFrete[]; erroFrete?: string; cupom: { ok: true; codigo: string; desconto: number; freteGratis: boolean; descricao: string } | { ok: false; erro: string } | null };

type Dados = { nome: string; whatsapp: string; email: string; cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string; obs: string };
const VAZIO: Dados = { nome: "", whatsapp: "", email: "", cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "", obs: "" };

const campo = "w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-3 text-[15px] outline-none focus:border-zinc-900";
const rotulo = "mb-1 block text-xs font-bold uppercase tracking-wide text-zinc-500";

const mascaraCep = (v: string) => v.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");
const mascaraTel = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};

export default function Carrinho({ lojaId, slug, nomeLoja, whatsapp, cor, pagamentos: pagamentosLoja, freteAtivo, modoVenda = "ambos", mostrarWhats = true }: { mostrarWhats?: boolean; modoVenda?: "catalogo" | "site" | "ambos"; lojaId: string; slug: string; nomeLoja: string; whatsapp: string | null; cor: string; pagamentos: boolean; freteAtivo: boolean }) {
  const pagamentos = pagamentosLoja && modoVenda !== "catalogo";
  const semZap = !mostrarWhats; // o lojista escondeu o WhatsApp: só pagamento online
  const modo = useRef<"whatsapp" | "pagar">("whatsapp");
  const [pagando, setPagando] = useState(false);
  const chave = `catalogol:pedido:${slug}`;
  const chaveDados = `catalogol:cliente:${slug}`;
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [etapa, setEtapa] = useState<1 | 2>(1);
  const [d, setD] = useState<Dados>(VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erro, setErro] = useState("");
  const [erroSistema, setErroSistema] = useState("");
  const [removido, setRemovido] = useState<{ item: ItemPedido; idx: number } | null>(null);
  const [cupomTxt, setCupomTxt] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState("");
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [freteSel, setFreteSel] = useState<string | null>(null);
  const [calculando, setCalculando] = useState(false);

  useEffect(() => {
    try {
      const lidos: ItemPedido[] = JSON.parse(localStorage.getItem(chave) ?? "[]");
      setItens(lidos);
      if (lidos.length) setTimeout(() => rastreia("InitiateCheckout", { itens: lidos.map((x) => ({ id: x.id, nome: x.nome, preco: x.preco, qtd: x.qtd })) }), 900);
      const salvo = JSON.parse(localStorage.getItem(chaveDados) ?? "null");
      if (salvo) setD({ ...VAZIO, ...salvo, obs: "" });
    } catch {}
  }, [chave, chaveDados]);

  function grava(novos: ItemPedido[]) {
    setItens(novos);
    try {
      localStorage.setItem(chave, JSON.stringify(novos));
      window.dispatchEvent(new Event("catalogol:pedido"));
    } catch {}
  }
  const set = (k: keyof Dados, v: string) => setD((x) => ({ ...x, [k]: v }));

  // Guarda o contato no carrinho para o lojista poder chamar quem não terminou a compra.
  useEffect(() => {
    if (etapa !== 2 || itens.length === 0) return;
    if (d.whatsapp.replace(/\D/g, "").length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) return;
    const t = setTimeout(() => {
      supabaseBrowser().rpc("salva_contato_carrinho", { p_loja: lojaId, p_visitante: idVisitante(), p_nome: d.nome, p_whatsapp: d.whatsapp, p_email: d.email }).then(() => {}, () => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [etapa, itens.length, d.nome, d.whatsapp, d.email, lojaId]);

  async function buscaCep(valor: string) {
    const cep = valor.replace(/\D/g, "");
    if (cep.length !== 8) return;
    setBuscandoCep(true);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const j = await r.json();
      if (!j.erro) setD((x) => ({ ...x, rua: j.logradouro || x.rua, bairro: j.bairro || x.bairro, cidade: j.localidade || x.cidade, uf: j.uf || x.uf }));
    } catch {}
    setBuscandoCep(false);
  }

  const total = itens.reduce((s, i) => s + (i.preco ?? 0) * i.qtd, 0);
  const temPrecoFaltando = itens.some((i) => i.preco == null);
  const qtd = itens.reduce((s, i) => s + i.qtd, 0);

  // Resumo vindo do servidor: preço do banco, cupom e opções de frete (SuperFrete).
  const cepNum = d.cep.replace(/\D/g, "");
  const itensChave = JSON.stringify(itens.map((i) => [i.id, i.qtd]));
  useEffect(() => {
    if (etapa !== 2 || itens.length === 0 || (!freteAtivo && !cupomAplicado)) return;
    if (freteAtivo && cepNum.length !== 8 && !cupomAplicado) return;
    let vivo = true;
    setCalculando(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch("/api/checkout/resumo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ loja_id: lojaId, itens: itens.map((i) => ({ id: i.id, qtd: i.qtd, preco: i.preco, personalizacao: i.personalizacao })), cep: cepNum, cupom: cupomAplicado || null }) });
        const j = await r.json();
        if (!vivo) return;
        if (!r.ok) throw new Error(j.erro ?? "Falha ao calcular.");
        setResumo(j);
        setFreteSel((atual) => (j.opcoes?.some((o: OpcaoFrete) => o.id === atual) ? atual : (j.opcoes?.[0]?.id ?? null)));
        if (j.cupom && !j.cupom.ok) setCupomAplicado("");
      } catch (e) {
        if (vivo) setResumo({ subtotal: null, desconto: 0, opcoes: [], erroFrete: e instanceof Error ? e.message : "Não consegui calcular o frete.", cupom: null });
      }
      if (vivo) setCalculando(false);
    }, 400);
    return () => { vivo = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, cepNum, cupomAplicado, itensChave, freteAtivo, lojaId]);

  const cupomOk = resumo?.cupom?.ok ? resumo.cupom : null;
  const desconto = cupomOk ? cupomOk.desconto : 0;
  const escolhido = resumo?.opcoes.find((o) => o.id === freteSel) ?? null;
  const subtotalFinal = resumo?.subtotal ?? total;
  const totalFinal = Math.round((subtotalFinal - desconto + (escolhido?.preco ?? 0)) * 100) / 100;
  const prazoTxt = (o: OpcaoFrete) => (o.prazo ? `até ${o.prazo} dia${o.prazo > 1 ? "s" : ""} úteis` : "");
  const freteIndisponivel = freteAtivo && cepNum.length === 8 && !calculando && (!!resumo?.erroFrete || (resumo != null && resumo.opcoes.length === 0));
  const podePagar = pagamentos && !temPrecoFaltando && total > 0 && (!freteAtivo || !!escolhido);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const pagar = (modo.current === "pagar" || semZap) && pagamentos && !temPrecoFaltando && total > 0 && (!freteAtivo || !!escolhido);
    if (!semZap && !whatsapp) return;
    if (d.nome.trim().length < 3) return setErro("Informe seu nome completo.");
    if (d.whatsapp.replace(/\D/g, "").length < 10) return setErro("Informe um WhatsApp com DDD.");
    if (d.cep.replace(/\D/g, "").length !== 8 || !d.rua.trim() || !d.numero.trim() || !d.cidade.trim() || !d.uf.trim()) return setErro("Preencha o endereço de entrega completo (CEP, rua, número, cidade e UF).");
    if (freteAtivo && !escolhido && !freteIndisponivel) return setErro("Escolha uma opção de frete para continuar.");
    if (semZap && !pagar) return setErro("O pagamento online não está disponível para este pedido agora. Tente novamente em instantes.");
    setErro("");
    setErroSistema("");
    try {
      localStorage.setItem(chaveDados, JSON.stringify({ ...d, obs: "" }));
    } catch {}
    const endereco = `${d.rua.trim()}, ${d.numero.trim()}${d.complemento.trim() ? ` - ${d.complemento.trim()}` : ""}\n${d.bairro.trim() ? `${d.bairro.trim()} - ` : ""}${d.cidade.trim()}/${d.uf.trim().toUpperCase()} - CEP ${d.cep}`;
    const linhas = itens.map((i) => `• ${i.qtd}x ${i.nome} (${i.tamanho})${i.personalizacao ? ` [${i.personalizacao}]` : ""}${i.preco != null ? ` - ${brl(i.preco * i.qtd)}` : ""}`);
    const texto = [
      `Olá! Quero fazer um pedido na ${nomeLoja}:`,
      "",
      ...linhas,
      "",
      ...(total > 0 && !temPrecoFaltando
        ? [
            `Produtos: ${brl(subtotalFinal)}`,
            ...(cupomOk ? [`Cupom ${cupomOk.codigo}: ${cupomOk.freteGratis ? "frete grátis" : `-${brl(desconto)}`}`] : []),
            escolhido ? `Frete (${escolhido.nome}${escolhido.prazo ? `, ${prazoTxt(escolhido)}` : ""}): ${escolhido.preco > 0 ? brl(escolhido.preco) : "grátis"}` : "Frete: a combinar",
            ...(escolhido ? [`*Total: ${brl(totalFinal)}*`] : []),
            "",
          ]
        : []),
      "*Meus dados*",
      `Nome: ${d.nome.trim()}`,
      `WhatsApp: ${d.whatsapp}`,
      ...(d.email.trim() ? [`E-mail: ${d.email.trim()}`] : []),
      "",
      "*Endereço de entrega*",
      endereco,
      ...(d.obs.trim() ? ["", `Obs.: ${d.obs.trim()}`] : []),
    ].join("\n");

    // Registra o pedido (com os dados do cliente) para o lojista; não bloqueia o WhatsApp se falhar.
    const pedidoId = crypto.randomUUID();
    const sb = supabaseBrowser();
    const base = {
      id: pedidoId,
      loja_id: lojaId,
      itens: itens.map((i) => ({ id: i.id, nome: i.nome, tamanho: i.tamanho, qtd: i.qtd, preco: i.preco, ...(i.personalizacao ? { personalizacao: i.personalizacao } : {}) })),
      total: temPrecoFaltando ? null : subtotalFinal,
    };
    const extras = {
      cupom_codigo: cupomOk?.codigo ?? null,
      desconto: desconto || null,
      frete_servico: escolhido?.id ?? null,
      frete_nome: escolhido?.nome ?? null,
      frete_valor: escolhido ? escolhido.preco : null,
      frete_prazo: escolhido?.prazo ?? null,
    };
    const cliente = { nome: d.nome.trim(), whatsapp: d.whatsapp, email: d.email.trim() || null, cep: d.cep, rua: d.rua.trim(), numero: d.numero.trim(), complemento: d.complemento.trim() || null, bairro: d.bairro.trim() || null, cidade: d.cidade.trim(), uf: d.uf.trim().toUpperCase(), obs: d.obs.trim() || null };
    const registro = (async () => {
      let { error } = await sb.from("pedidos").insert({ ...base, ...extras, cliente_nome: cliente.nome, cliente });
      const sem = (error?.message ?? "").match(/ESTOQUE\|([^|]*)\|([^|]*)\|(\d+)/);
      if (sem) throw new Error(`Acabou o estoque de ${sem[1]}${sem[2] ? ` no tamanho ${sem[2]}` : ""}${Number(sem[3]) > 0 ? ` (restam ${sem[3]})` : ""}. Volte ao carrinho e ajuste o pedido.`);
      if (error) {
        console.error("Falha ao registrar pedido:", error);
        if (pagar) return false;
        ({ error } = await sb.from("pedidos").insert(base));
        if (error) return console.error("Falha ao registrar pedido (básico):", error);
      }
      sb.rpc("fecha_carrinho", { p_loja: lojaId, p_visitante: idVisitante() }).then(() => {}, () => {});
      await fetch("/api/notifica", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo: "pedido", id: pedidoId }), keepalive: true }).catch(() => {});
      return true;
    })();
    if (pagar) {
      setPagando(true);
      try {
        if ((await registro) === false) throw new Error("Não consegui registrar o pedido. Tente de novo.");
        try { localStorage.removeItem(chave); } catch {}
        window.location.href = `/catalogo/${slug}/pagamento?pedido=${pedidoId}`;
      } catch (err) {
        const m = err instanceof Error ? err.message : "Falha ao abrir o pagamento.";
        if (m.startsWith("Acabou o estoque")) setErro(m); else setErroSistema(m);
        setPagando(false);
      }
      return;
    }
    // Dá um instante para o pedido ser registrado e o lojista ser avisado; segue para o WhatsApp de qualquer forma.
    try {
      await Promise.race([registro, new Promise((r) => setTimeout(r, 4000))]);
    } catch (err) {
      return setErro(err instanceof Error ? err.message : "Não consegui registrar o pedido.");
    }
    rastreia("Lead", { itens: itens.map((x) => ({ id: x.id, nome: x.nome, preco: x.preco, qtd: x.qtd })), valor: subtotalFinal });
    window.location.href = `https://wa.me/${whatsappInternacional(whatsapp ?? "")}?text=${encodeURIComponent(texto)}`;
  }

  const passo = (n: number, t: string) => (
    <span className={`flex items-center gap-2 text-sm font-bold ${etapa === n ? "" : "text-zinc-400"}`}>
      <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs text-white" style={{ background: etapa >= n ? cor : "#a1a1aa" }}>{n}</span>
      {t}
    </span>
  );

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-6">
      <Link href={`/catalogo/${slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 transition hover:border-zinc-900">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m15 18-6-6 6-6" /></svg>
        Continuar escolhendo
      </Link>
      <div className="flex items-center gap-4">
        {passo(1, "Meu pedido")}
        <span className="h-px flex-1 bg-zinc-200" />
        {passo(2, "Seus dados")}
      </div>

      {itens.length === 0 && <p className="rounded-2xl border border-zinc-200 p-8 text-center text-zinc-500">Seu pedido está vazio.</p>}
      <DesfazerRemocao
        item={removido?.item ?? null}
        onFechar={() => setRemovido(null)}
        onDesfazer={() => { if (!removido) return; const novo = [...itens]; novo.splice(Math.min(removido.idx, novo.length), 0, removido.item); grava(novo); setRemovido(null); setEtapa(1); }}
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md"
      />

      {itens.length > 0 && etapa === 1 && (
        <>
          <ul className="divide-y rounded-2xl border border-zinc-200">
            {itens.map((i, idx) => (
              <li key={i.id + i.tamanho + (i.personalizacao ?? "")} className="flex items-center gap-3 p-3 text-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.foto && <img src={i.foto} alt="" className="h-16 w-16 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug">{i.nome}</p>
                  <p className="text-zinc-500">Tamanho {i.tamanho} · {brl(i.preco)}</p>
                  {i.personalizacao && <p className="text-xs text-zinc-500">{i.personalizacao}</p>}
                </div>
                <div className="flex flex-col items-end gap-1">
                  <div className="flex items-center gap-2">
                    <button className="h-7 w-7 rounded-lg border" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: Math.max(1, x.qtd - 1) } : x)))}>−</button>
                    {i.qtd}
                    <button className="h-7 w-7 rounded-lg border" onClick={() => grava(itens.map((x, k) => (k === idx ? { ...x, qtd: x.qtd + 1 } : x)))}>+</button>
                  </div>
                  <button className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-600 transition hover:bg-red-50 hover:text-red-600" onClick={() => { setRemovido({ item: i, idx }); grava(itens.filter((_, k) => k !== idx)); }}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3" /></svg>
                    Remover
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {!temPrecoFaltando && (
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-zinc-500">{qtd} {qtd === 1 ? "item" : "itens"} · {freteAtivo ? "frete calculado na próxima etapa" : "frete calculado no atendimento"}</span>
              <span className="text-xl font-extrabold">{brl(total)}</span>
            </div>
          )}
          <button onClick={() => setEtapa(2)} className="w-full rounded-xl py-4 text-sm font-extrabold uppercase tracking-widest text-white" style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}>
            Continuar
          </button>
        </>
      )}

      {itens.length > 0 && etapa === 2 && (
        <form onSubmit={enviar} className="space-y-4">
          <p className="text-sm text-zinc-600">Preencha seus dados para a loja calcular o frete e confirmar o pedido. {semZap ? "Depois você escolhe como pagar." : "Depois você segue para o WhatsApp."}</p>
          <div>
            <label className={rotulo}>Nome completo *</label>
            <input className={campo} value={d.nome} onChange={(e) => set("nome", e.target.value)} autoComplete="name" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={rotulo}>WhatsApp *</label>
              <input className={campo} inputMode="tel" placeholder="(21) 99999-9999" value={d.whatsapp} onChange={(e) => set("whatsapp", mascaraTel(e.target.value))} autoComplete="tel" />
            </div>
            <div>
              <label className={rotulo}>E-mail (opcional)</label>
              <input className={campo} type="email" value={d.email} onChange={(e) => set("email", e.target.value)} autoComplete="email" />
            </div>
          </div>
          <div>
            <label className={rotulo}>CEP * {buscandoCep && <span className="normal-case text-zinc-400">buscando...</span>}</label>
            <input className={campo} inputMode="numeric" placeholder="00000-000" value={d.cep} onChange={(e) => { const v = mascaraCep(e.target.value); set("cep", v); buscaCep(v); }} autoComplete="postal-code" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className={rotulo}>Rua *</label>
              <input className={campo} value={d.rua} onChange={(e) => set("rua", e.target.value)} autoComplete="address-line1" />
            </div>
            <div>
              <label className={rotulo}>Número *</label>
              <input className={campo} value={d.numero} onChange={(e) => set("numero", e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={rotulo}>Complemento</label>
              <input className={campo} value={d.complemento} onChange={(e) => set("complemento", e.target.value)} />
            </div>
            <div>
              <label className={rotulo}>Bairro</label>
              <input className={campo} value={d.bairro} onChange={(e) => set("bairro", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className={rotulo}>Cidade *</label>
              <input className={campo} value={d.cidade} onChange={(e) => set("cidade", e.target.value)} />
            </div>
            <div>
              <label className={rotulo}>UF *</label>
              <input className={campo} maxLength={2} value={d.uf} onChange={(e) => set("uf", e.target.value.toUpperCase())} />
            </div>
          </div>
          {freteAtivo && (
            <div>
              <label className={rotulo}>Frete *</label>
              {cepNum.length !== 8 && <p className="rounded-xl border border-dashed border-zinc-300 p-3 text-sm text-zinc-500">Informe o CEP para ver as opções de frete.</p>}
              {cepNum.length === 8 && calculando && !resumo && <p className="rounded-xl border border-zinc-200 p-3 text-sm text-zinc-500">Calculando o frete...</p>}
              {cepNum.length === 8 && resumo && resumo.opcoes.length > 0 && (
                <ul className="space-y-2">
                  {resumo.opcoes.map((o) => (
                    <li key={o.id}>
                      <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition ${freteSel === o.id ? "border-zinc-900 bg-zinc-50" : "border-zinc-300"}`}>
                        <input type="radio" name="frete" checked={freteSel === o.id} onChange={() => setFreteSel(o.id)} className="h-4 w-4" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{o.nome}</span>
                          {o.prazo && <span className="block text-xs text-zinc-500">{prazoTxt(o)}</span>}
                        </span>
                        <span className="font-bold">{o.preco > 0 ? brl(o.preco) : <span className="text-emerald-600">Grátis</span>}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {freteIndisponivel && <ErroWhats mensagem={resumo?.erroFrete ?? "Não consegui calcular o frete para este CEP."} whatsapp={semZap ? null : whatsapp} nomeLoja={nomeLoja} />}
            </div>
          )}
          <div>
            <label className={rotulo}>Cupom de desconto</label>
            {cupomOk ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-800">
                <span><b>{cupomOk.codigo}</b> aplicado · {cupomOk.descricao}</span>
                <button type="button" onClick={() => { setCupomAplicado(""); setCupomTxt(""); setResumo((r) => (r ? { ...r, cupom: null, desconto: 0 } : r)); }} className="text-xs font-semibold underline">Remover</button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <input className={`${campo} uppercase`} value={cupomTxt} onChange={(e) => setCupomTxt(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setCupomAplicado(cupomTxt.trim().toUpperCase()); } }} placeholder="Digite o código" autoCapitalize="characters" />
                  <button type="button" disabled={!cupomTxt.trim() || calculando} onClick={() => setCupomAplicado(cupomTxt.trim().toUpperCase())} className="shrink-0 rounded-xl border border-zinc-300 px-5 text-sm font-bold transition hover:border-zinc-900 disabled:opacity-50">Aplicar</button>
                </div>
                {resumo?.cupom && !resumo.cupom.ok && <p className="mt-1.5 text-sm font-semibold text-red-600">{resumo.cupom.erro}</p>}
              </>
            )}
          </div>
          {!temPrecoFaltando && total > 0 && (
            <div className="space-y-1.5 rounded-2xl bg-zinc-50 p-4 text-sm">
              <div className="flex justify-between"><span className="text-zinc-500">Produtos</span><span>{brl(subtotalFinal)}</span></div>
              {cupomOk && <div className="flex justify-between text-emerald-700"><span>Cupom {cupomOk.codigo}</span><span>{cupomOk.freteGratis ? "frete grátis" : `-${brl(desconto)}`}</span></div>}
              {freteAtivo && <div className="flex justify-between"><span className="text-zinc-500">Frete</span><span>{escolhido ? (escolhido.preco > 0 ? brl(escolhido.preco) : "Grátis") : "a calcular"}</span></div>}
              <div className="flex items-baseline justify-between border-t border-zinc-200 pt-2"><span className="font-bold">Total</span><span className="text-xl font-extrabold">{brl(freteAtivo && !escolhido ? subtotalFinal - desconto : totalFinal)}</span></div>
            </div>
          )}
          <div>
            <label className={rotulo}>Observações (opcional)</label>
            <textarea className={campo} rows={2} value={d.obs} onChange={(e) => set("obs", e.target.value)} />
          </div>
          {erro && <p className="text-sm font-semibold text-red-600">{erro}</p>}
          <ErroWhats mensagem={erroSistema} whatsapp={semZap ? null : whatsapp} nomeLoja={nomeLoja} />
          {semZap || whatsapp ? (
            <div className="space-y-3">
            {podePagar && (
              <button onClick={() => { modo.current = "pagar"; }} disabled={pagando} className="w-full rounded-xl py-4 text-sm font-extrabold uppercase tracking-widest text-white disabled:opacity-60" style={{ background: `var(--cor-botao, ${cor})`, color: "var(--cor-botao-texto, #fff)" }}>
                {pagando ? "Abrindo pagamento..." : "Pagar agora (Pix ou cartão)"}
              </button>
            )}
            {!semZap && !(podePagar && modoVenda === "site") && <button onClick={() => { modo.current = "whatsapp"; }} disabled={pagando} className={`w-full rounded-xl py-4 text-sm font-extrabold uppercase tracking-widest disabled:opacity-60 ${podePagar ? "border border-[#25d366] text-[#128c4a]" : "bg-[#25d366] text-white"}`}>{podePagar ? "Combinar pelo WhatsApp" : "Enviar pedido pelo WhatsApp"}</button>}
            {semZap && !podePagar && <p className="text-center text-sm font-semibold text-red-600">O pagamento online ainda não está disponível nesta loja.</p>}
            {podePagar && !freteAtivo && <p className="text-center text-xs text-zinc-500">O pagamento online cobra só os produtos. O frete é combinado com a loja.</p>}
            </div>
          ) : (
            <p className="text-sm text-red-600">Esta loja ainda não configurou o WhatsApp.</p>
          )}
          <button type="button" onClick={() => setEtapa(1)} className="w-full rounded-xl border border-zinc-300 py-3 text-sm font-semibold text-zinc-800 transition hover:border-zinc-900">Voltar ao pedido</button>
        </form>
      )}
    </main>
  );
}
