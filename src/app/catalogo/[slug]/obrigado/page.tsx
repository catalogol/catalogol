import { notFound } from "next/navigation";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { supabasePublico } from "@/lib/supabase/public";
import { whatsappInternacional } from "@/lib/format";
import { lerVitrine, LOJA_DEMO } from "@/lib/padroes";
import { clienteAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export default async function Obrigado({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ pedido?: string }> }) {
  const { slug } = await params;
  const { pedido } = await searchParams;
  const { data: loja } = await supabasePublico().from("lojas").select("nome,whatsapp,cor_principal,vitrine").eq("slug", slug).maybeSingle();
  if (!loja) notFound();
  let status: string | null = null;
  if (pedido && /^[0-9a-f-]{36}$/i.test(pedido)) {
    try {
      const { data } = await clienteAdmin().from("pedidos").select("pagamento_status").eq("id", pedido).maybeSingle();
      status = data?.pagamento_status ?? null;
    } catch {}
  }
  const ok = status === "approved";
  const pendente = !ok && status !== "expired" && status !== "canceled" && status !== "failed";
  const titulo = ok ? "Pagamento aprovado!" : pendente ? "Pagamento em análise" : "Pedido recebido";
  const texto = ok
    ? "Recebemos o seu pagamento. A loja já foi avisada e vai preparar o seu pedido."
    : pendente
      ? "Assim que o pagamento for confirmado, a loja é avisada automaticamente. Se pagou por Pix, pode levar alguns minutos."
      : "Se você não concluiu o pagamento, volte ao catálogo e refaça o pedido ou fale com a loja.";
  const whats = loja.whatsapp && lerVitrine((loja as { vitrine?: unknown }).vitrine, false, slug === LOJA_DEMO).mostrarWhats ? whatsappInternacional(loja.whatsapp) : null;
  return (
    <main className="mx-auto max-w-md space-y-5 px-4 py-16 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl text-white" style={{ background: ok ? "#16a34a" : loja.cor_principal }}>{ok ? "✓" : "…"}</div>
      <h1 className="text-2xl font-extrabold">{titulo}</h1>
      <p className="text-zinc-600">{texto}</p>
      {whats && <a href={`https://wa.me/${whats}?text=${encodeURIComponent(`Olá! Acabei de fazer um pedido na ${loja.nome}.`)}`} className="block rounded-xl bg-[#25d366] py-3.5 text-sm font-extrabold uppercase tracking-widest text-white">Falar com a loja no WhatsApp</a>}
      <Link href={`/catalogo/${slug}`} className="block rounded-xl border border-zinc-300 py-3 text-sm font-semibold">Voltar ao catálogo</Link>
    </main>
  );
}
