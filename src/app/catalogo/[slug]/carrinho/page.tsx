import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import Carrinho from "./Carrinho";

export default async function CarrinhoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let { data: loja } = await supabasePublico().from("lojas").select("id,nome,whatsapp,cor_principal,pagamentos_ativo,frete_ativo").eq("slug", slug).maybeSingle();
  if (!loja) ({ data: loja } = (await supabasePublico().from("lojas").select("id,nome,whatsapp,cor_principal").eq("slug", slug).maybeSingle()) as { data: typeof loja });
  if (!loja) notFound();
  return <Carrinho lojaId={loja.id} slug={slug} nomeLoja={loja.nome} whatsapp={loja.whatsapp} cor={loja.cor_principal} pagamentos={Boolean(loja.pagamentos_ativo)} freteAtivo={Boolean((loja as { frete_ativo?: boolean }).frete_ativo)} />;
}
