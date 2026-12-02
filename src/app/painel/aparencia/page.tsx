"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { enviaImagem } from "@/lib/imagem";
import type { Banner } from "@/lib/loja";

type Estado = { id: string; slug: string; nome: string; logo_url: string | null; slogan: string; aviso: string; cor_principal: string; cor_secundaria: string; banners: Banner[] };

export default function Aparencia() {
  const router = useRouter();
  const db = supabaseBrowser();
  const [e, setE] = useState<Estado | null>(null);
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    const { data } = await db.from("lojas").select("id,slug,nome,logo_url,slogan,aviso,cor_principal,cor_secundaria,banners").eq("dono_id", sessao.session.user.id).maybeSingle();
    if (!data) return router.replace("/painel");
    setE({ ...data, slogan: data.slogan ?? "", aviso: data.aviso ?? "", banners: Array.isArray(data.banners) ? data.banners : [] } as Estado);
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  async function sobe(tipo: "logo" | "banner", arquivo: File | undefined) {
    if (!arquivo || !e) return;
    setOcupado(true);
    setMsg("Enviando imagem...");
    try {
      const { data: sessao } = await db.auth.getSession();
      const url = await enviaImagem(tipo, arquivo, sessao.session!.access_token, tipo === "logo" ? 600 : 1920);
      setE(tipo === "logo" ? { ...e, logo_url: url } : { ...e, banners: [...e.banners, { url }] });
      setMsg("Imagem enviada. Clique em Salvar para publicar.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha ao enviar.");
    }
    setOcupado(false);
  }

  async function salva() {
    if (!e) return;
    const { error } = await db
      .from("lojas")
      .update({
        logo_url: e.logo_url,
        slogan: e.slogan.trim() || null,
        aviso: e.aviso.trim() || null,
        cor_principal: e.cor_principal,
        cor_secundaria: e.cor_secundaria,
        banners: e.banners.map((b) => ({ url: b.url, ...(b.link?.trim() ? { link: b.link.trim() } : {}) })),
      })
      .eq("id", e.id);
    setMsg(error ? error.message : "Salvo! O catálogo atualiza em até 1 minuto.");
  }

  if (!e) return <main className="p-6">Carregando...</main>;
  const move = (i: number, d: number) => {
    const b = [...e.banners];
    const j = i + d;
    if (j < 0 || j >= b.length) return;
    [b[i], b[j]] = [b[j], b[i]];
    setE({ ...e, banners: b });
  };
  const campo = "w-full rounded-lg border border-neutral-600 bg-transparent p-3";

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4 sm:p-6">
      <div className="flex items-center justify-between">
        <Link href="/painel" className="text-sm underline">← Voltar ao painel</Link>
        <Link href={`/catalogo/${e.slug}`} target="_blank" className="text-sm underline">Ver meu catálogo</Link>
      </div>
      <h1 className="text-2xl font-bold">Aparência do catálogo</h1>

      <section className="space-y-3 rounded-lg border border-neutral-700 p-4">
        <h2 className="font-semibold">Logotipo</h2>
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-32 items-center justify-center rounded bg-white p-2">
            {e.logo_url ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={e.logo_url} alt="Logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-neutral-500">Sem logo</span>}
          </div>
          <div className="space-y-2 text-sm">
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} onChange={(ev) => sobe("logo", ev.target.files?.[0])} />
            {e.logo_url && <button onClick={() => setE({ ...e, logo_url: null })} className="block underline">Remover logo</button>}
            <p className="text-neutral-400">PNG com fundo transparente fica melhor.</p>
          </div>
        </div>
        <label className="block text-sm">Frase abaixo do nome (opcional)
          <input value={e.slogan} onChange={(ev) => setE({ ...e, slogan: ev.target.value })} placeholder="O melhor catálogo do mercado" maxLength={60} className={`${campo} mt-1`} />
        </label>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-700 p-4">
        <h2 className="font-semibold">Cores</h2>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <label>Cor principal (botões, preços, destaques)
            <input type="color" value={e.cor_principal} onChange={(ev) => setE({ ...e, cor_principal: ev.target.value })} className="mt-1 block h-12 w-full rounded" />
          </label>
          <label>Cor da faixa de avisos
            <input type="color" value={e.cor_secundaria} onChange={(ev) => setE({ ...e, cor_secundaria: ev.target.value })} className="mt-1 block h-12 w-full rounded" />
          </label>
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-700 p-4">
        <h2 className="font-semibold">Faixa de avisos no topo</h2>
        <textarea value={e.aviso} onChange={(ev) => setE({ ...e, aviso: ev.target.value })} rows={4} placeholder={"Promoção: 3 camisas por R$ 500\nPronta entrega disponível\nÚltimas unidades de vários modelos"} className={campo} />
        <p className="text-xs text-neutral-400">Um aviso por linha. Eles rolam sozinhos. Deixe vazio para esconder a faixa.</p>
      </section>

      <section className="space-y-3 rounded-lg border border-neutral-700 p-4">
        <h2 className="font-semibold">Banners</h2>
        <p className="text-xs text-neutral-400">Tamanho ideal: 1920 × 720 px (retangular). Vários banners viram um carrossel. O link é opcional (ex.: um time ou categoria do seu catálogo).</p>
        {e.banners.map((b, i) => (
          <div key={b.url} className="space-y-2 rounded border border-neutral-700 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.url} alt={`Banner ${i + 1}`} className="aspect-[16/6] w-full rounded object-cover" />
            <input value={b.link ?? ""} onChange={(ev) => setE({ ...e, banners: e.banners.map((x, k) => (k === i ? { ...x, link: ev.target.value } : x)) })} placeholder="Link ao clicar (opcional), ex.: /catalogo/sua-loja?categoria=Retrô" className={`${campo} text-sm`} />
            <div className="flex gap-3 text-sm">
              <button onClick={() => move(i, -1)} className="underline">Subir</button>
              <button onClick={() => move(i, 1)} className="underline">Descer</button>
              <button onClick={() => setE({ ...e, banners: e.banners.filter((_, k) => k !== i) })} className="underline">Remover</button>
            </div>
          </div>
        ))}
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={ocupado} onChange={(ev) => { sobe("banner", ev.target.files?.[0]); ev.target.value = ""; }} />
      </section>

      <button onClick={salva} disabled={ocupado} className="w-full rounded-lg bg-green-700 p-4 font-semibold text-white disabled:opacity-50">Salvar</button>
      {msg && <p className="text-sm text-neutral-300">{msg}</p>}
    </main>
  );
}
