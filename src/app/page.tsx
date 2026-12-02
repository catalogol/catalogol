import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-8 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/catalogol-logo.svg" alt="Catalogol" className="h-16 w-auto" />
      <p className="text-zinc-600">Seu catálogo de camisas de time, com pedido direto no WhatsApp.</p>
      <Link href="/entrar" className="rounded-xl bg-gradient-to-r from-[#9B1FE0] to-[#C724FF] px-6 py-3 font-semibold text-white">Entrar ou criar conta</Link>
    </main>
  );
}
