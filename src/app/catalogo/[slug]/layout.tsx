import { notFound } from "next/navigation";
import { getLoja, textoSobre } from "@/lib/loja";
import { whatsappInternacional } from "@/lib/format";
import Cabecalho from "./_c/Cabecalho";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const loja = await getLoja((await params).slug);
  return { title: loja ? `${loja.nome} | Catálogo` : "Catálogo" };
}

export default async function LojaLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const loja = await getLoja(slug);
  if (!loja) notFound();

  const avisos = (loja.aviso ?? "").split("\n").map((a) => a.trim()).filter(Boolean);
  const whats = loja.whatsapp ? whatsappInternacional(loja.whatsapp) : null;

  return (
    <div className="loja overflow-x-clip" style={{ ["--cor" as string]: loja.cor_principal }}>
      {avisos.length > 0 && (
        <div className="overflow-hidden py-2 text-xs font-bold sm:text-sm" style={{ background: loja.cor_secundaria, color: textoSobre(loja.cor_secundaria) }}>
          <div className="faixa-rolante">
            {[0, 1].map((k) => (
              <div key={k} className="flex shrink-0 items-center" aria-hidden={k === 1}>
                {avisos.map((a, i) => (
                  <span key={i} className="flex items-center">
                    <span className="px-6">{a}</span>
                    <span className="h-1.5 w-1.5 rotate-45 bg-current opacity-70" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      <Cabecalho slug={slug} nome={loja.nome} logo={loja.logo_url} slogan={loja.slogan} cor={loja.cor_principal} />
      {children}
      {whats && (
        <a
          href={`https://wa.me/${whats}?text=${encodeURIComponent(`Olá! Vim pelo catálogo da ${loja.nome}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar no WhatsApp"
          className="fixed bottom-5 left-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[#25d366] text-white shadow-lg"
        >
          <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M20.5 3.5A11 11 0 0 0 3.2 17.3L2 22l4.8-1.2A11 11 0 1 0 20.5 3.5Zm-8.5 17a9 9 0 0 1-4.6-1.3l-.3-.2-2.8.7.8-2.7-.2-.3a9 9 0 1 1 7.1 3.8Zm5-6.7c-.3-.1-1.6-.8-1.9-.9s-.5-.1-.7.1-.8.9-.9 1.1-.3.2-.6.1a7.400 7.400 0 0 1-3.700-3.200c-.3-.5.3-.5.8-1.500.1-.2 0-.4 0-.5s-.7-1.700-1-2.300c-.3-.6-.5-.5-.7-.5h-.6a1.200 1.200 0 0 0-.9.4 3.700 3.700 0 0 0-1.100 2.700 6.400 6.400 0 0 0 1.400 3.400 14.600 14.600 0 0 0 5.600 4.900c2 .8 2.800.9 3.800.7a3.200 3.200 0 0 0 2.100-1.500 2.600 2.600 0 0 0 .2-1.500c-.1-.1-.3-.2-.6-.3Z" /></svg>
        </a>
      )}
    </div>
  );
}
