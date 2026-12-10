"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const DIAS_AVISO = 7;

/** Aviso de vencimento: nos 7 dias antes de a assinatura vencer (e enquanto a loja ainda está no ar), mostra um contador para renovar. */
export default function RenovaPopup({ pagoAte, ativa, nome }: { pagoAte: string | null; ativa: boolean; nome: string }) {
  const [agora, setAgora] = useState<number | null>(null);
  const [fechado, setFechado] = useState(true);
  const chave = `catalogol:renova:${pagoAte}`;

  useEffect(() => {
    setAgora(Date.now());
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    try { setFechado(sessionStorage.getItem(chave) === "1"); } catch { setFechado(false); }
  }, [chave]);

  if (!ativa || !pagoAte || agora == null || fechado) return null;
  // Vale até o fim do dia do vencimento, no horário de Brasília.
  const fim = new Date(`${pagoAte}T23:59:59-03:00`).getTime();
  const resta = fim - agora;
  if (resta > DIAS_AVISO * 86_400_000) return null;
  const vencida = resta <= 0;
  const s = Math.max(0, Math.floor(resta / 1000));
  const blocos: [number, string][] = [[Math.floor(s / 86400), "dias"], [Math.floor((s % 86400) / 3600), "horas"], [Math.floor((s % 3600) / 60), "min"], [s % 60, "seg"]];
  const fecha = () => { try { sessionStorage.setItem(chave, "1"); } catch {} setFechado(true); };
  const dataBr = pagoAte.split("-").reverse().join("/");

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="Renovar assinatura">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl">⏰</div>
        <h2 className="mt-3 text-xl font-extrabold text-zinc-900">{vencida ? "Sua assinatura venceu" : "Sua loja vence em breve"}</h2>
        <p className="mt-1 text-sm text-zinc-600">
          {vencida ? `Renove agora para ${nome} continuar no ar.` : `Renove até ${dataBr} para ${nome} não sair do ar.`}
        </p>
        {!vencida && (
          <div className="mt-4 grid grid-cols-4 gap-2">
            {blocos.map(([n, r]) => (
              <div key={r} className="rounded-2xl bg-zinc-100 py-3">
                <div className="text-2xl font-extrabold tabular-nums text-zinc-900">{String(n).padStart(2, "0")}</div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">{r}</div>
              </div>
            ))}
          </div>
        )}
        <Link href="/painel/assinatura" onClick={fecha} className="p-btn-primario mt-5 block rounded-xl px-4 py-3 text-sm font-bold">Renovar agora</Link>
        <button onClick={fecha} className="mt-2 text-xs font-semibold text-zinc-500 underline">Lembrar depois</button>
      </div>
    </div>
  );
}
