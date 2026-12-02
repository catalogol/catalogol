import { notFound } from "next/navigation";
import { getLoja } from "@/lib/loja";

export const revalidate = 60;

export default async function Informacoes({ params }: { params: Promise<{ slug: string }> }) {
  const loja = await getLoja((await params).slug);
  if (!loja) notFound();
  const blocos = [
    { id: "sobre", t: "Sobre a loja", x: `A ${loja.nome} trabalha com camisas de time de alta qualidade, com atendimento direto pelo WhatsApp do começo ao fim.` },
    { id: "trocas", t: "Trocas e devoluções", x: "Se o tamanho não servir ou houver algum problema, chame no WhatsApp em até 7 dias após o recebimento que resolvemos a troca." },
    { id: "prazo", t: "Prazo de entrega", x: "Enviamos para todo o Brasil com código de rastreio. O prazo depende do tipo de envio escolhido e da sua região; confirmamos tudo no atendimento." },
    { id: "pagamento", t: "Formas de pagamento", x: "Aceitamos PIX e cartão de crédito. Combine os detalhes e o parcelamento direto no WhatsApp." },
    { id: "duvidas", t: "Tirar dúvidas", x: "Ficou com alguma dúvida? Chame no WhatsApp e respondemos rapidinho." },
  ];
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-8">
      <h1 className="text-3xl font-extrabold tracking-tight">Informações</h1>
      {blocos.map((b) => (
        <section key={b.id} id={b.id} className="scroll-mt-24">
          <h2 className="text-xl font-extrabold">{b.t}</h2>
          <p className="mt-2 leading-relaxed text-zinc-600">{b.x}</p>
        </section>
      ))}
    </main>
  );
}
