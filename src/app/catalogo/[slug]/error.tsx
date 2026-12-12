"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import ErroWhats from "./_c/ErroWhats";
import { lerVitrine, LOJA_DEMO } from "@/lib/padroes";

/** Se qualquer página do catálogo quebrar, o cliente é levado ao WhatsApp da loja em vez de ficar sem resposta. */
export default function ErroCatalogo({ reset }: { error: Error; reset: () => void }) {
  const { slug } = useParams<{ slug: string }>();
  const [loja, setLoja] = useState<{ nome: string; whatsapp: string | null } | null>(null);
  useEffect(() => {
    supabaseBrowser().from("lojas").select("nome,whatsapp,vitrine").eq("slug", slug).maybeSingle().then(({ data }: { data: { nome: string; whatsapp: string | null; vitrine?: unknown } | null }) => setLoja(data ? { nome: data.nome, whatsapp: lerVitrine(data.vitrine, false, slug === LOJA_DEMO).mostrarWhats ? data.whatsapp : null } : null));
  }, [slug]);
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <h1 className="text-xl font-extrabold">Opa, algo não saiu como esperado</h1>
      <ErroWhats mensagem="Não conseguimos abrir esta página agora." whatsapp={loja?.whatsapp ?? null} nomeLoja={loja?.nome ?? "loja"} className="text-left" />
      <button onClick={reset} className="rounded-xl border border-zinc-300 px-5 py-3 text-sm font-semibold">Tentar de novo</button>
    </main>
  );
}
