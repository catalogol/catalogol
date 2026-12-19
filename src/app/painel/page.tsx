"use client";
import { PopupBonus, useBonus } from "./BonusIndique";
import Link from "next/link";
import { useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { valorPedido } from "@/lib/faturamento";
import { useLoja } from "./LojaContext";
import { btnPreto, card, Selo, Titulo } from "./ui";

type Pedido = { id: string; numero: number | null; total: number | null; desconto: number | null; frete_valor: number | null; valor_pago: number | null; pagamento_status: string | null; status: string; cliente_nome: string | null; criado_em: string };

export default function Inicio() {
  const { loja, db } = useLoja();
  const [prod, setProd] = useState({ total: 0, ativos: 0, semPreco: 0 });
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [pagos, setPagos] = useState({ qtd: 0, valor: 0 });
  const chaveCard = `catalogol:card-passos:${loja.id}`;
  const [fechado, setFechado] = useState(false);
  useEffect(() => {
    try { setFechado(localStorage.getItem(chaveCard) === "1"); } catch {}
  }, [chaveCard]);
  const fechaCard = () => {
    setFechado(true);
    try { localStorage.setItem(chaveCard, "1"); } catch {}
  };

  useEffect(() => {
    (async () => {
      const base = () => db.from("produtos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id);
      const [t, a, s, ped] = await Promise.all([
        base(),
        base().eq("ativo", true),
        base().is("preco", null),
        db.from("pedidos").select("id,numero,total,desconto,frete_valor,valor_pago,pagamento_status,status,cliente_nome,criado_em").eq("loja_id", loja.id).gte("criado_em", new Date(Date.now() - 30 * 864e5).toISOString()).order("criado_em", { ascending: false }),
      ]);
      setProd({ total: t.count ?? 0, ativos: a.count ?? 0, semPreco: s.count ?? 0 });
      setPedidos((ped.data as Pedido[]) ?? []);
      const { data: ap } = await db.from("pedidos").select("total,desconto,frete_valor,valor_pago").eq("loja_id", loja.id).or("pagamento_status.eq.approved,status.in.(pago,atendido)").limit(20000);
      const lista = (ap as Pedido[]) ?? [];
      setPagos({ qtd: lista.length, valor: lista.reduce((s, p) => s + valorPedido(p), 0) });
    })();
  }, [db, loja.id]);

  const validos = pedidos.filter((p) => p.status !== "cancelado");
  const sete = Date.now() - 7 * 864e5;
  const ult7 = validos.filter((p) => new Date(p.criado_em).getTime() >= sete);
  const soma = (l: Pedido[]) => l.reduce((s, p) => s + (p.total ?? 0), 0);
  const pendentes = pedidos.filter((p) => p.status !== "cancelado" && !!p.pagamento_status && !["approved", "rejected", "cancelled"].includes(p.pagamento_status));
  const valorPendente = pendentes.reduce((s, p) => s + Math.max(0, (p.total ?? 0) - Number(p.desconto ?? 0) + Number(p.frete_valor ?? 0)), 0);
  const novos = pedidos.filter((p) => p.status === "novo").length;
  const temBanner = Array.isArray(loja.banners) && loja.banners.length > 0;

  const passos = [
    { ok: !!loja.whatsapp, texto: "Cadastrar o WhatsApp que recebe os pedidos", href: "/painel/configuracoes" },
    { ok: prod.total > 0, texto: "Adicionar seus primeiros produtos", href: "/painel/produtos/importar" },
    { ok: prod.total > 0 && prod.semPreco < prod.total, texto: "Definir o preço dos produtos", href: "/painel/produtos" },
    { ok: !!loja.logo_url, texto: "Subir a logo da loja", href: "/painel/aparencia" },
    { ok: temBanner, texto: "Criar um banner para o topo do catálogo", href: "/painel/aparencia" },
  ];
  const faltam = passos.filter((p) => !p.ok);

  const feitos = passos.length - faltam.length;
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";

  const [bonusAberto, setBonusAberto] = useState(false);
  const { comissao: modoComissao } = useBonus();
  return (
    <div className="space-y-6">
      <Titulo sub="Resumo da sua loja nos últimos dias." acoes={<Link href="/painel/produtos/importar" className={btnPreto}>+ Importar produtos</Link>}>
        {saudacao}, <span className="p-texto-marca">{loja.nome}</span>
      </Titulo>

      {!modoComissao && (
        <button type="button" onClick={() => setBonusAberto(true)} className="flex w-full items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0A5CFF] to-[#00B8FF] p-5 text-left text-white shadow-lg shadow-blue-500/25 transition hover:brightness-105">
          <span>
            <span className="block text-2xl font-extrabold">Ganhe R$ 100,00</span>
          </span>
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/20 text-xl">→</span>
        </button>
      )}
      <PopupBonus aberto={bonusAberto} onFechar={() => setBonusAberto(false)} />

      <a href="https://chat.whatsapp.com/L1RoWciL8LkIMeSgNSEiKp" target="_blank" rel="noopener noreferrer" className="flex w-full items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 transition hover:bg-emerald-100/70">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
          <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8.5 8.5 0 01-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1121 12z" /><path d="M8.5 10.5c.5 2 2.500 4 5 5M8.5 10.5l1-1.500M13.500 15.500l1.500-1" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-extrabold text-emerald-900">Entre no grupo dos lojistas</span>
          <span className="block text-sm text-emerald-800/80">Novidades da plataforma, estratégias de venda, integrações e promoções.</span>
        </span>
        <span className="hidden shrink-0 rounded-full bg-[#25D366] px-4 py-2 text-sm font-bold text-white sm:block">Entrar no grupo</span>
        <span className="shrink-0 text-xl text-emerald-700 sm:hidden">→</span>
      </a>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Metrica rotulo="Pedidos (7 dias)" valor={String(ult7.length)} icone="M6 2h12l2 5v14H4V7zM4 7h16M9 11h6" />
        <Metrica rotulo="Valor (7 dias)" valor={brl(soma(ult7))} icone="M12 2v20M17 6.5C17 4.6 14.8 4 12 4S7 5 7 7.5 9.5 11 12 11.5s5 1.2 5 4S14.8 20 12 20s-5-.8-5-3" destaque />
        <Metrica rotulo="Pedidos (30 dias)" valor={String(validos.length)} icone="M3 17l6-6 4 4 8-8M15 7h6v6" />
        <Metrica rotulo={`Pagos (${pagos.qtd})`} valor={brl(pagos.valor)} icone="M5 13l4 4L19 7" destaque />
        <Metrica rotulo={`Pendentes (${pendentes.length})`} valor={brl(valorPendente)} icone="M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        <Metrica rotulo="Produtos no ar" valor={`${prod.ativos} de ${prod.total}`} icone="M20 7l-8-4-8 4v10l8 4 8-4zM4 7l8 4 8-4M12 11v10" />
      </div>

      {faltam.length > 0 && !fechado && (
        <section className={`${card} relative`}>
          <button type="button" onClick={fechaCard} aria-label="Fechar" title="Fechar" className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">✕</button>
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Falta pouco para sua loja ficar completa</h2>
              <p className="mt-0.5 text-sm text-zinc-500">{feitos} de {passos.length} passos feitos</p>
            </div>
            <span className="mr-8 text-2xl font-extrabold p-texto-marca">{Math.round((feitos / passos.length) * 100)}%</span>
          </div>
          <div className="mb-4 h-2 overflow-hidden rounded-full bg-zinc-100">
            <div className="h-full rounded-full bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} />
          </div>
          <ul className="space-y-1 text-sm">
            {passos.map((p) => (
              <li key={p.texto}>
                {p.ok ? (
                  <span className="flex items-center gap-3 rounded-xl px-2 py-2 text-zinc-400">
                    <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-xs text-white">✓</span>
                    <span className="line-through">{p.texto}</span>
                  </span>
                ) : (
                  <Link href={p.href} className="group flex items-center gap-3 rounded-xl px-2 py-2 font-semibold hover:bg-blue-50/70">
                    <span className="h-5 w-5 rounded-full border-2 border-zinc-300 group-hover:border-[#0A5CFF]" />
                    {p.texto}
                    <span className="ml-auto text-[#0A5CFF] opacity-0 transition group-hover:opacity-100">→</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className={`${card} lg:col-span-3`}>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-bold">Pedidos recentes {novos > 0 && <Selo cor="azul">{novos} novo(s)</Selo>}</h2>
            <Link href="/painel/pedidos" className="text-sm font-semibold text-[#0A5CFF] hover:underline">Ver todos</Link>
          </div>
          {pedidos.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-500">Quando um cliente enviar um pedido pelo WhatsApp, ele aparece aqui.</p>
          ) : (
            <ul className="divide-y divide-zinc-100 text-sm">
              {pedidos.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0 truncate"><b className="font-semibold">#{p.numero}</b> · {p.cliente_nome || "Cliente"} <span className="text-zinc-400">· {new Date(p.criado_em).toLocaleDateString("pt-BR")}</span></span>
                  <span className="shrink-0 font-bold">{brl(p.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0A5CFF] to-[#00B8FF] p-5 text-white shadow-sm lg:col-span-2">
          <div className="absolute -right-8 -top-8 h-36 w-36 rounded-full bg-white/15 blur-2xl" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo-branco.svg" alt="" className="absolute -bottom-4 -right-3 h-32 w-auto opacity-20" />
          <p className="relative text-sm font-medium text-white/80">Link do seu catálogo</p>
          <a href={`https://${loja.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className="relative mt-1 block break-all text-lg font-extrabold leading-snug hover:underline">{loja.slug}.catalogol.com</a>
          <p className="relative mt-3 text-sm text-white/80">Compartilhe no Instagram e no WhatsApp para começar a receber pedidos.</p>
        </section>
      </div>
    </div>
  );
}

function Metrica({ rotulo, valor, icone, destaque }: { rotulo: string; valor: string; icone: string; destaque?: boolean }) {
  return (
    <div className={`${card} relative overflow-hidden`}>
      <span className={`grid h-10 w-10 place-items-center rounded-xl ${destaque ? "bg-gradient-to-br from-[#0A5CFF] to-[#00B8FF] text-white shadow-md shadow-blue-500/30" : "bg-blue-50 text-[#0A5CFF]"}`}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icone} /></svg>
      </span>
      <p className="mt-3 text-xs font-semibold text-zinc-500">{rotulo}</p>
      <p className="mt-0.5 text-2xl font-extrabold tracking-tight">{valor}</p>
    </div>
  );
}
