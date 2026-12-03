import { whatsappInternacional } from "@/lib/format";

/** Erro do site visto pelo cliente: explica e leva direto ao WhatsApp da loja, para ele nunca ficar sem resposta. */
export default function ErroWhats({ mensagem, whatsapp, nomeLoja, className = "" }: { mensagem: string; whatsapp: string | null; nomeLoja: string; className?: string }) {
  if (!mensagem) return null;
  const link = whatsapp ? `https://wa.me/${whatsappInternacional(whatsapp)}?text=${encodeURIComponent(`Olá! Tive um problema no site da ${nomeLoja}: "${mensagem}". Pode me ajudar com o meu pedido?`)}` : null;
  return (
    <div className={`space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm ${className}`} role="alert">
      <p className="font-semibold text-red-700">{mensagem}</p>
      {link && (
        <>
          <p className="text-red-800/80">Sem problema: chame a loja no WhatsApp que a gente resolve o seu pedido por lá.</p>
          <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center rounded-xl bg-[#25d366] px-5 py-3 text-sm font-extrabold uppercase tracking-widest text-white">Falar com a loja no WhatsApp</a>
        </>
      )}
    </div>
  );
}
