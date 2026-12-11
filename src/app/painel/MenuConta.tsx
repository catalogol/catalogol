"use client";
import { useState } from "react";
import Link from "next/link";

type Props = { nome: string; logo: string | null; email: string; admin: boolean; onSair: () => void };

export default function MenuConta({ nome, logo, email, admin, onSair }: Props) {
  const [aberto, setAberto] = useState(false);
  const inicial = (nome || "?").trim().charAt(0).toUpperCase();
  const item = "block rounded-lg px-3 py-2.5 text-[14px] font-medium text-zinc-800 hover:bg-zinc-100";
  const fecha = () => setAberto(false);
  return (
    <div className="relative">
      <button type="button" onClick={() => setAberto((v) => !v)} aria-expanded={aberto} aria-haspopup="menu" className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-2 py-1.5 text-sm font-bold text-zinc-900 hover:border-zinc-400">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="h-6 w-6 rounded-md bg-white object-contain" />
        ) : (
          <span className="grid h-6 w-6 place-items-center rounded-md bg-[#0A5CFF]/10 text-xs font-extrabold text-[#0A5CFF]">{inicial}</span>
        )}
        <span className="hidden max-w-[120px] truncate sm:block">{nome}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`text-zinc-400 transition-transform ${aberto ? "rotate-180" : ""}`} aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {aberto && (
        <>
          <div className="fixed inset-0 z-40" onClick={fecha} />
          <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-zinc-200 bg-white p-2 shadow-xl">
            <Link href="/painel/assinatura" onClick={fecha} className={item}>Planos e pagamentos</Link>
            <Link href="/painel/configuracoes" onClick={fecha} className={item}>Dados da loja</Link>
            <div className="my-2 border-t border-zinc-100" />
            <p className="truncate px-3 pb-1 pt-1 text-xs text-zinc-500">{email}</p>
            <Link href="/painel/conta" onClick={fecha} className={item}>Dados da conta</Link>
            <Link href="/painel/conta#notificacoes" onClick={fecha} className={item}>Notificações</Link>
            {admin && <Link href="/admin" onClick={fecha} className={item}>Admin</Link>}
            <div className="my-2 border-t border-zinc-100" />
            <button type="button" onClick={() => { fecha(); onSair(); }} className={`${item} w-full text-left`}>Sair</button>
          </div>
        </>
      )}
    </div>
  );
}
