"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Linha = { evento: string; ok: boolean; http?: number; erro?: string; teste?: unknown };

/** Cadastra na Sync Pay os avisos do Pix Automático (cobrança paga, renovada, cancelada). Rodar uma vez. */
export default function PixAutomatico() {
  const [ocupado, setOcupado] = useState(false);
  const [res, setRes] = useState<Linha[] | null>(null);
  const [erro, setErro] = useState("");
  async function roda() {
    setOcupado(true); setErro(""); setRes(null);
    const tk = (await supabaseBrowser().auth.getSession()).data.session?.access_token ?? "";
    const r = await fetch("/api/admin/syncpay-webhooks", { method: "POST", headers: { Authorization: `Bearer ${tk}` } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) setErro(d.erro ?? "Não consegui cadastrar."); else setRes(d.resultado);
    setOcupado(false);
  }
  return (
    <main className="mx-auto max-w-2xl p-6">
      <Link href="/admin" className="text-sm font-semibold text-[#0A5CFF] hover:underline">← Admin</Link>
      <h1 className="mt-3 text-2xl font-extrabold">Pix Automático: avisos da Sync Pay</h1>
      <p className="mt-2 text-sm text-zinc-600">Cadastra na Sync Pay os avisos que renovam ou cancelam a loja sozinhos (cobrança paga, assinatura renovada, assinatura cancelada, autorização cancelada). Precisa rodar uma vez só; rodar de novo cria avisos repetidos.</p>
      <button onClick={roda} disabled={ocupado} className="mt-4 rounded-xl bg-zinc-900 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">{ocupado ? "Cadastrando…" : "Cadastrar avisos na Sync Pay"}</button>
      {erro && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{erro}</p>}
      {res && (
        <ul className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-sm">
          {res.map((l) => (
            <li key={l.evento} className="px-4 py-3">
              <b>{l.evento}</b>: {l.ok ? <span className="text-emerald-700">cadastrado</span> : <span className="text-red-700">falhou ({l.http}) {l.erro}</span>}
              {l.teste != null && <pre className="mt-1 overflow-x-auto rounded bg-zinc-50 p-2 text-[11px] text-zinc-600">{JSON.stringify(l.teste)}</pre>}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
