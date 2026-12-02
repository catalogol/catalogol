import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-4xl font-bold">Catalogol</h1>
      <p className="text-zinc-600">Seu catálogo de camisas de time, com pedido direto no WhatsApp.</p>
      <Link href="/entrar" className="rounded bg-emerald-700 px-6 py-3 font-semibold text-white">Entrar ou criar conta</Link>
    </main>
  );
}
