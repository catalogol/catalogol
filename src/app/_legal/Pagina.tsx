import Link from "next/link";

export const EMAIL_CONTATO = "contato.catalogol@gmail.com";

/** Moldura das páginas legais (termos e privacidade): simples, legível e sempre clara. */
export function Pagina({ titulo, atualizado, children }: { titulo: string; atualizado: string; children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-white text-zinc-800" style={{ colorScheme: "light" }}>
      <header className="border-b border-zinc-100">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
          <Link href="/" aria-label="Catalogol">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-7 w-auto" />
          </Link>
          <Link href="/entrar" className="text-sm font-semibold text-[#0A5CFF] hover:underline">Entrar</Link>
        </div>
      </header>
      <article className="mx-auto max-w-3xl px-6 py-10 [&_h2]:mb-2 [&_h2]:mt-9 [&_h2]:text-lg [&_h2]:font-extrabold [&_h2]:text-zinc-900 [&_li]:mt-1.5 [&_p]:mt-3 [&_p]:leading-relaxed [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-3xl font-extrabold tracking-tight text-zinc-900">{titulo}</h1>
        <p className="!mt-2 text-sm text-zinc-500">Última atualização: {atualizado}</p>
        {children}
        <div className="mt-12 flex flex-wrap gap-5 border-t border-zinc-100 pt-6 text-sm font-semibold text-[#0A5CFF]">
          <Link href="/termos" className="hover:underline">Termos de Serviço</Link>
          <Link href="/privacidade" className="hover:underline">Política de Privacidade</Link>
          <Link href="/cookies" className="hover:underline">Política de Cookies</Link>
          <Link href="/" className="hover:underline">Voltar ao site</Link>
        </div>
      </article>
    </main>
  );
}
