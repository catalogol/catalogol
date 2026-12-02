import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/public";
import Carrinho from "./Carrinho";

export default async function CarrinhoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data: loja } = await supabasePublico().from("lojas").select("nome,whatsapp").eq("slug", slug).maybeSingle();
  if (!loja) notFound();
  return <Carrinho slug={slug} nomeLoja={loja.nome} whatsapp={loja.whatsapp} />;
}
