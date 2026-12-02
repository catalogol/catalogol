"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { brl } from "@/lib/format";
import { useLoja } from "./LojaContext";
import { card, Selo, Titulo } from "./ui";

type Pedido = { id: string; numero: number | null; total: number | null; status: string; cliente_nome: string | null; criado_em: string };

export default function Inicio() {
  const { loja, db } = useLoja();
  const [prod, setProd] = useState({ total: 0, ativos: 0, semPreco: 0 });
  const [pedidos, setPedidos] = useState<Pedido[]>([]);

  useEffect(() => {
    (async () => {
      const base = () => db.from("produtos").select("id", { count: "exact", head: true }).eq("loja_id", loja.id);
      const [t, a, s, ped] = await Promise.all([
        base(),
        base().eq("ativo", true),
        base().is("preco", null),
        db.from("pedidos").select("id,numero,total,status,cliente_nome,criado_em").eq("loja_id", loja.id).gte("criado_em", new Date(Date.now() - 30 * 864e5).toISOString()).order("criado_em", { ascending: false }),
      ]);
      setProd({ total: t.count ?? 0, ativos: a.count ?? 0, semPreco: s.count ?? 0 });
      setPedidos((ped.data as Pedido[]) ?? []);
    })();
  }, [db, loja.id]);

  const validos = pedidos.filter((p) => p.status !== "cancelado");
  const sete = Date.now() - 7 * 864e5;
  const ult7 = validos.filter((p) => new Date(p.criado_em).getTime() >= sete);
  const soma = (l: Pedido[]) => l.reduce((s, p) => s + (p.total ?? 0), 0);
  const novos = pedidos.filter((p) => p.status === "novo").length;
  const temBanner = Array.isArray(loja.banners) && loja.banners.length > 0;

  const passos = [
    { ok: !!loja.whatsapp, texto: "Cadastrar o WhatsApp que recebe os pedidos", href: "/painel/configuracoes" },
    { ok: prod.total > 0, texto: "Adicionar seus primeiros produtos", href: "/painel/produtos/importar" },
    { ok: prod.total > 0 && prod.semPreco === 0, texto: "Definir o preço de todos os produtos", href: "/painel/produtos" },
    { ok: !!loja.logo_url, texto: "Subir a logo da loja", href: "/painel/aparencia" },
    { ok: temBanner, texto: "Criar um banner para o topo do catálogo", href: "/painel/aparencia" },
  ];
  const faltam = passos.filter((p) => !p.ok);

  return (
    <div className="space-y-5">
      <Titulo>Olá, {loja.nome}</Titulo>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metrica rotulo="Pedidos (7 dias)" valor={String(ult7.length)} />
        <Metrica rotulo="Valor (7 dias)" valor={brl(soma(ult7))} />
        <Metrica rotulo="Pedidos (30 dias)" valor={String(validos.length)} />
        <Metrica rotulo="Produtos no ar" valor={`${prod.ativos} de ${prod.total}`} />
      </div>

      {faltam.length > 0 && (
        <section className={card}>
          <h2 className="mb-1 font-semibold">Falta pouco para sua loja ficar completa</h2>
          <p className="mb-3 text-sm text-zinc-500">{passos.length - faltam.length} de {passos.length} passos feitos</p>
          <ul className="space-y-1.5 text-sm">
            {passos.map((p) => (
              <li key={p.texto} className="flex items-center gap-2">
                <span className={`grid h-5 w-5 place-items-center rounded-full text-xs ${p.ok ? "bg-emerald-600 text-white" : "border border-zinc-300"}`}>{p.ok ? "✓" : ""}</span>
                {p.ok ? <span className="text-zinc-400 line-through">{p.texto}</span> : <Link href={p.href} className="font-medium underline">{p.texto}</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Pedidos recentes {novos > 0 && <Selo cor="amarelo">{novos} novo(s)</Selo>}</h2>
          <Link href="/painel/pedidos" className="text-sm underline">Ver todos</Link>
        </div>
        {pedidos.length === 0 ? (
          <p className="text-sm text-zinc-500">Quando um cliente enviar um pedido pelo WhatsApp, ele aparece aqui.</p>
        ) : (
          <ul className="divide-y divide-zinc-100 text-sm">
            {pedidos.slice(0, 5).map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2">
                <span>#{p.numero} · {p.cliente_nome || "Cliente"} <span className="text-zinc-400">· {new Date(p.criado_em).toLocaleDateString("pt-BR")}</span></span>
                <span className="font-semibold">{brl(p.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={card}>
        <p className="text-sm text-zinc-500">Link do seu catálogo</p>
        <Link href={`/catalogo/${loja.slug}`} target="_blank" className="font-semibold underline">catalogol.vercel.app/catalogo/{loja.slug}</Link>
      </section>
    </div>
  );
}

function Metrica({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className={card}>
      <p className="text-xs text-zinc-500">{rotulo}</p>
      <p className="mt-1 text-xl font-bold">{valor}</p>
    </div>
  );
}
