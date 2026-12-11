import { redirect } from "next/navigation";

/** Link de divulgação do fornecedor: guarda o código e leva para o cadastro. */
export default async function Page({ params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params;
  redirect(`/entrar?modo=criar&f=${encodeURIComponent(codigo.toLowerCase().slice(0, 40))}`);
}
