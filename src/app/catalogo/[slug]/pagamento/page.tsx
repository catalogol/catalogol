import { notFound, redirect } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import { clienteAdmin } from "@/lib/supabase/admin";
import { chavePublica } from "@/lib/mercadopago";
import { whatsappInternacional } from "@/lib/format";
import { lerVitrine, LOJA_DEMO } from "@/lib/padroes";
import { confirmaPedidoInfinitePay } from "@/lib/infinitepay";
import Pagamento from "./Pagamento";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pagamento", robots: { index: false } };

const passouDeUmaHora = (iso: string) => Date.now() - new Date(iso).getTime() > 60 * 60 * 1000;

export default async function PaginaPagamento({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ pedido?: string; transaction_nsu?: string; slug?: string }> }) {
  const { slug } = await params;
  const { pedido, transaction_nsu: transacao, slug: fatura } = await searchParams;
  const { data: loja } = await supabasePublico().from("lojas").select("id,nome,whatsapp,cor_principal,pagamento_provedor,infinitepay_handle,vitrine").eq("slug", slug).maybeSingle();
  if (!loja) notFound();
  if (!pedido || !/^[0-9a-f-]{36}$/i.test(pedido)) redirect(`/catalogo/${slug}`);
  const { data: p } = await clienteAdmin().from("pedidos").select("id,numero,total,criado_em,loja_id,pagamento_status,pagamento_meio,pagamento_bandeira,cliente").eq("id", pedido).eq("loja_id", loja.id).maybeSingle();
  if (!p) redirect(`/catalogo/${slug}`);
  const infinite = loja.pagamento_provedor === "infinitepay" && !!loja.infinitepay_handle;
  // Volta da InfinitePay: confere o pagamento na hora (não depende do aviso automático).
  let statusInicial = p.pagamento_status;
  if (infinite && statusInicial !== "approved" && transacao && fatura && (await confirmaPedidoInfinitePay(p.id, transacao, fatura))) statusInicial = "approved";
  const expirado = passouDeUmaHora(p.criado_em) && statusInicial !== "approved";
  const chave = infinite ? "infinitepay" : await chavePublica(loja.id);
  const c = p.cliente as { nome?: string; email?: string | null } | null;
  return (
    <Pagamento
      slug={slug}
      lojaNome={loja.nome}
      cor={loja.cor_principal}
      whats={loja.whatsapp && lerVitrine((loja as { vitrine?: unknown }).vitrine, false, slug === LOJA_DEMO).mostrarWhats ? whatsappInternacional(loja.whatsapp) : null}
      pedidoId={p.id}
      numero={p.numero}
      valor={Number(p.total ?? 0)}
      email={c?.email ?? ""}
      chavePublica={chave}
      statusInicial={statusInicial}
      infinitePay={infinite}
      expirado={expirado}
    />
  );
}
