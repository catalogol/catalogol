"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { enviaImagem } from "@/lib/imagem";
import { achaTime } from "@/lib/times";
import { slugify } from "@/lib/format";
import { AvisoProvider, useMsg } from "../../painel/Aviso";
import { card } from "../../painel/ui";

type Item = { nome: string; chave: string; qtd: number; img: string | null; temPadrao: boolean };

export default function AdminEscudos() {
  return (
    <AvisoProvider>
      <EscudosInterno />
    </AvisoProvider>
  );
}

function EscudosInterno() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "negado" | "ok">("carregando");
  const [itens, setItens] = useState<Item[]>([]);
  const [msg, setMsg] = useMsg();
  const [soFaltando, setSoFaltando] = useState(true);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: admin } = await db.rpc("eh_admin");
    if (!admin) return setEstado("negado");
    const [{ data: prods }, { data: extras }] = await Promise.all([
      db.from("produtos").select("time_nome").not("time_nome", "is", null).limit(20000),
      db.from("escudos_extra").select("slug,url"),
    ]);
    const extra = new Map((extras ?? []).map((x: { slug: string; url: string }) => [x.slug, x.url]));
    const mapa = new Map<string, Item>();
    for (const p of (prods ?? []) as { time_nome: string }[]) {
      const t = achaTime(p.time_nome);
      const chave = t?.slug ?? slugify(p.time_nome);
      const atual = mapa.get(chave);
      if (atual) atual.qtd += 1;
      else mapa.set(chave, { nome: t?.nome ?? p.time_nome, chave, qtd: 1, img: (extra.get(chave) as string | undefined) ?? t?.escudo ?? null, temPadrao: !!t?.escudo });
    }
    setItens([...mapa.values()].sort((a, b) => Number(!!a.img) - Number(!!b.img) || b.qtd - a.qtd));
    setEstado("ok");
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function sobe(item: Item, arquivo: File | undefined) {
    if (!arquivo) return;
    setMsg(`Enviando escudo de ${item.nome}...`);
    try {
      const { data: sessao } = await db.auth.getSession();
      const url = await enviaImagem("escudo", arquivo, sessao.session!.access_token, 256);
      const { error } = await db.from("escudos_extra").upsert({ slug: item.chave, nome: item.nome, url });
      if (error) throw new Error(error.message);
      setMsg(`Escudo de ${item.nome} salvo. Aparece nos catálogos em até 1 minuto.`);
      carrega();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
  }

  if (estado === "carregando")
    return (
      <div className="painel grid place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/cubo.svg" alt="" className="h-14 w-auto animate-pulse" />
      </div>
    );
  if (estado === "negado") return <div className="painel p-6">Acesso restrito.</div>;
  const lista = soFaltando ? itens.filter((i) => !i.img) : itens;

  return (
    <div className="painel"><main className="p-entra mx-auto max-w-3xl space-y-4 p-4 sm:p-8">
      <div className="flex items-center justify-between">
        <Link href="/admin" className="rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold shadow-sm ring-1 ring-zinc-200 hover:bg-zinc-50">← Admin</Link>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={soFaltando} onChange={(e) => setSoFaltando(e.target.checked)} /> Só os sem escudo</label>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight">Escudos dos times</h1>
      <p className="text-sm text-zinc-500">Times que aparecem nos produtos das lojas. Envie o escudo uma vez e ele vale para todos os catálogos. Use PNG com fundo transparente, de preferência quadrado.</p>
            <ul className={`${card} divide-y divide-zinc-100 !py-2`}>
        {lista.map((i) => (
          <li key={i.chave} className="flex items-center gap-3 py-3">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-200 bg-white">
              {i.img ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.img} alt={i.nome} className="h-full w-full object-contain p-2" /> : <span className="text-xs text-zinc-500">sem</span>}
            </span>
            <div className="flex-1">
              <div className="font-semibold">{i.nome}</div>
              <div className="text-xs text-zinc-500">{i.qtd} produto(s){i.temPadrao ? " · escudo padrão" : ""}</div>
            </div>
            <input type="file" accept="image/png,image/jpeg,image/webp" className="w-48 text-xs" onChange={(e) => { sobe(i, e.target.files?.[0]); e.target.value = ""; }} />
          </li>
        ))}
        {lista.length === 0 && <li className="py-6 text-center text-zinc-500">Todos os times já têm escudo.</li>}
      </ul>
    </main></div>
  );
}
