"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { brl, slugify, soDigitos } from "@/lib/format";

type Loja = { id: string; slug: string; nome: string; cor_principal: string; whatsapp: string | null; ativa: boolean };
type Produto = { id: string; nome: string; categoria: string | null; preco: number | null; ativo: boolean };

export default function Painel() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [carregando, setCarregando] = useState(true);
  const [loja, setLoja] = useState<Loja | null>(null);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [msg, setMsg] = useState("");
  const [admin, setAdmin] = useState(false);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data: l } = await db.from("lojas").select("id,slug,nome,cor_principal,whatsapp,ativa").eq("dono_id", sessao.session.user.id).maybeSingle();
    setLoja(l);
    db.rpc("eh_admin").then((r: { data: unknown }) => setAdmin(!!r.data));
    if (l) {
      const { data: p } = await db.from("produtos").select("id,nome,categoria,preco,ativo").eq("loja_id", l.id).order("criado_em", { ascending: false }).limit(500);
      setProdutos(p ?? []);
    }
    setCarregando(false);
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function criaLoja(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data: sessao } = await db.auth.getSession();
    const nome = String(f.get("nome")).trim();
    const slug = slugify(String(f.get("slug") || nome));
    const { error } = await db.from("lojas").insert({
      dono_id: sessao.session!.user.id,
      nome,
      slug,
      whatsapp: soDigitos(String(f.get("whatsapp"))),
    });
    if (error) setMsg(error.code === "23505" ? "Esse endereço já está em uso, escolha outro." : error.message);
    else carrega();
  }

  async function salva(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!loja) return;
    const f = new FormData(e.currentTarget);
    const { error } = await db
      .from("lojas")
      .update({ nome: String(f.get("nome")).trim(), cor_principal: String(f.get("cor")), whatsapp: soDigitos(String(f.get("whatsapp"))) })
      .eq("id", loja.id);
    setMsg(error ? error.message : "Salvo.");
    carrega();
  }

  async function alterna(p: Produto) {
    await db.from("produtos").update({ ativo: !p.ativo }).eq("id", p.id);
    carrega();
  }

  async function sair() {
    await db.auth.signOut();
    router.replace("/entrar");
  }

  if (carregando) return <main className="p-8">Carregando...</main>;

  if (!loja) {
    return (
      <main className="mx-auto max-w-md p-6">
        <h1 className="mb-4 text-2xl font-bold">Crie sua loja</h1>
        <form onSubmit={criaLoja} className="flex flex-col gap-3">
          <input name="nome" required placeholder="Nome da loja" className="rounded border p-3" />
          <input name="slug" placeholder="Endereço (ex.: minhaloja)" className="rounded border p-3" />
          <input name="whatsapp" required placeholder="WhatsApp com DDD (ex.: 21999999999)" className="rounded border p-3" />
          <button className="rounded bg-emerald-700 p-3 font-semibold text-white">Criar loja</button>
        </form>
        {msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{loja.nome}</h1>
        <div className="flex gap-4">
          {admin && <Link href="/admin" className="text-sm text-zinc-600 underline">Admin</Link>}
          <button onClick={sair} className="text-sm text-zinc-600 underline">Sair</button>
        </div>
      </header>

      <section className="rounded border p-4">
        <p className="text-sm text-zinc-600">Seu catálogo:</p>
        <Link className="font-semibold text-emerald-700 underline" href={`/catalogo/${loja.slug}`} target="_blank">
          /catalogo/{loja.slug}
        </Link>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Dados da loja</h2>
        <form key={loja.id + loja.nome} onSubmit={salva} className="grid gap-3 sm:grid-cols-2">
          <input name="nome" defaultValue={loja.nome} required className="rounded border p-3 sm:col-span-2" />
          <input name="whatsapp" defaultValue={loja.whatsapp ?? ""} placeholder="WhatsApp" className="rounded border p-3" />
          <label className="flex items-center gap-3 rounded border p-3 text-sm">
            Cor principal <input name="cor" type="color" defaultValue={loja.cor_principal} />
          </label>
          <button className="rounded bg-emerald-700 p-3 font-semibold text-white sm:col-span-2">Salvar</button>
        </form>
        {msg && <p className="mt-2 text-sm text-zinc-700">{msg}</p>}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Produtos ({produtos.length})</h2>
          <div className="flex gap-2">
            <Link href="/painel/aparencia" className="rounded border px-4 py-2 text-sm font-semibold">
              Aparência
            </Link>
            <Link href="/painel/importar" className="rounded bg-zinc-900 px-4 py-2 text-sm font-semibold text-white">
              Importar do Yupoo
            </Link>
          </div>
        </div>
        <ul className="divide-y rounded border">
          {produtos.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 p-3 text-sm">
              <span className={p.ativo ? "" : "text-zinc-400 line-through"}>{p.nome}</span>
              <span className="flex items-center gap-3">
                <span className="text-zinc-500">{p.categoria}</span>
                <span className="font-semibold">{brl(p.preco)}</span>
                <button onClick={() => alterna(p)} className="text-xs underline">{p.ativo ? "Ocultar" : "Mostrar"}</button>
              </span>
            </li>
          ))}
          {produtos.length === 0 && <li className="p-4 text-sm text-zinc-500">Nenhum produto ainda. Comece importando do Yupoo.</li>}
        </ul>
      </section>
    </main>
  );
}
