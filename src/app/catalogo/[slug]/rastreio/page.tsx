"use client";
import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { linkRastreio } from "@/lib/rastreio";

type R = { numero: number; status: string; criado_em: string; pago: boolean; codigo: string | null; transportadora: string | null; enviado_em: string | null; itens: { nome: string; tamanho: string; qtd: number }[] };

function Etapa({ ok, t, d }: { ok: boolean; t: string; d?: string }) {
  return (
    <li className="flex gap-3">
      <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${ok ? "bg-emerald-500 text-white" : "bg-zinc-200 text-zinc-400"}`}>{ok ? "✓" : ""}</span>
      <div><p className={`font-bold ${ok ? "" : "text-zinc-400"}`}>{t}</p>{d && <p className="text-sm text-zinc-500">{d}</p>}</div>
    </li>
  );
}

function Conteudo() {
  const { slug } = useParams<{ slug: string }>();
  const q = useSearchParams();
  const [n, setN] = useState(q.get("n") ?? "");
  const [tel, setTel] = useState("");
  const [r, setR] = useState<R | null>(null);
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  async function busca(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true); setErro(""); setR(null);
    try {
      const res = await fetch(`/api/rastreio?slug=${encodeURIComponent(slug)}&n=${encodeURIComponent(n.replace(/\D/g, ""))}&tel=${encodeURIComponent(tel)}`);
      const j = await res.json();
      if (!res.ok) setErro(j.erro ?? "Não foi possível consultar.");
      else setR(j);
    } catch {
      setErro("Sem conexão. Tente de novo.");
    }
    setBusy(false);
  }
  useEffect(() => { /* abre limpo: o WhatsApp é a chave de segurança */ }, []);

  const cancelado = r && (r.status === "cancelado" || r.status === "perdido");
  const link = r?.codigo ? linkRastreio(r.codigo, r.transportadora) : null;
  const campo = "w-full rounded-xl border border-zinc-300 bg-white px-3 py-3 text-[15px] outline-none focus:border-black";
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Acompanhar pedido</h1>
      <p className="mt-1 text-zinc-500">Digite o número do pedido e o WhatsApp que você usou na compra.</p>
      <form onSubmit={busca} className="mt-5 space-y-3">
        <input className={campo} inputMode="numeric" placeholder="Número do pedido (ex.: 35)" value={n} onChange={(e) => setN(e.target.value)} required />
        <input className={campo} inputMode="tel" placeholder="Seu WhatsApp (com DDD)" value={tel} onChange={(e) => setTel(e.target.value)} required />
        <button disabled={busy} className="w-full rounded-xl px-4 py-3 font-bold text-white disabled:opacity-60" style={{ background: "var(--cor-botao, #000)" }}>{busy ? "Consultando..." : "Rastrear pedido"}</button>
      </form>
      {erro && <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{erro}</p>}
      {r && (
        <section className="mt-6 space-y-5 rounded-2xl border border-zinc-200 bg-white p-5">
          <div>
            <p className="text-sm text-zinc-500">Pedido #{r.numero} · {new Date(r.criado_em).toLocaleDateString("pt-BR")}</p>
            <ul className="mt-1 text-sm">{r.itens.map((i, k) => <li key={k}>{i.qtd}× {i.nome}{i.tamanho ? ` (${i.tamanho})` : ""}</li>)}</ul>
          </div>
          {cancelado ? (
            <p className="font-bold text-red-700">Este pedido foi cancelado.</p>
          ) : (
            <ol className="space-y-4">
              <Etapa ok t="Pedido recebido" />
              <Etapa ok={r.pago} t="Pagamento confirmado" />
              <Etapa ok={!!r.codigo} t="Pedido enviado" d={r.enviado_em ? new Date(r.enviado_em).toLocaleDateString("pt-BR") : undefined} />
              <Etapa ok={r.status === "atendido"} t="Entregue" />
            </ol>
          )}
          {r.codigo ? (
            <div className="rounded-xl bg-zinc-50 p-4">
              <p className="text-sm text-zinc-500">Código de rastreio{r.transportadora ? ` · ${r.transportadora}` : ""}</p>
              <p className="mt-1 break-all font-mono text-lg font-bold">{r.codigo}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold" onClick={() => navigator.clipboard?.writeText(r.codigo!)}>Copiar código</button>
                <a className="rounded-lg px-3 py-2 text-sm font-semibold text-white" style={{ background: "var(--cor-botao, #000)" }} href={link!} target="_blank" rel="noopener noreferrer">Rastrear na transportadora</a>
              </div>
            </div>
          ) : !cancelado && <p className="text-sm text-zinc-500">Assim que o pedido for enviado, o código de rastreio aparece aqui.</p>}
        </section>
      )}
    </main>
  );
}

export default function Rastreio() {
  return <Suspense><Conteudo /></Suspense>;
}
