"use client";
import { useEffect, useState } from "react";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";

/** Aviso de cookies: só aparece em lojas que usam pixels/analytics, e eles só carregam depois do "Aceitar". */
export default function AvisoCookies({ slug, nome }: { slug: string; nome: string }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    try { setAberto(localStorage.getItem(`cookies-${slug}`) === null); } catch { setAberto(false); }
  }, [slug]);
  if (!aberto) return null;
  const escolher = (v: "sim" | "nao") => {
    try { localStorage.setItem(`cookies-${slug}`, v); } catch {}
    setAberto(false);
    window.dispatchEvent(new Event("cookies-escolha"));
  };
  return (
    <div role="dialog" aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl border border-zinc-200 bg-white p-4 text-zinc-800 shadow-2xl sm:bottom-5">
      <p className="text-sm leading-relaxed">
        A <b>{nome}</b> usa cookies para o site funcionar e, com a sua permissão, para medir acessos e mostrar anúncios mais relevantes. Saiba mais na{" "}
        <Link href={`/catalogo/${slug}/informacoes#cookies`} className="font-semibold underline">Política de cookies</Link>.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => escolher("sim")} className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-bold text-white">Aceitar</button>
        <button type="button" onClick={() => escolher("nao")} className="rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-bold text-zinc-800">Recusar</button>
      </div>
    </div>
  );
}
