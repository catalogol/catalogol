"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Tipo = "ok" | "erro" | "carregando";
type Item = { id: number; texto: string; tipo: Tipo };

const AvisoCtx = createContext<(texto: string) => void>(() => {});
export const useAviso = () => useContext(AvisoCtx);

function tipoDe(texto: string): Tipo {
  if (/(\.\.\.|…)\s*$|^(salvando|enviando|excluindo|lendo|importando|checando)/i.test(texto)) return "carregando";
  // Começou como sucesso = verde, mesmo que a frase tenha palavras como "já está".
  if (/^(salvo|salva|pronto|feito|conclu[ií]d|(?:\p{L}+ )?(?:enviad|criad|atualizad|copiad|renomead|exclu[ií]d|removid|publicad|importad|ativad|liberad|confirmad))/iu.test(texto.trim()) && !/n[aã]o |falha|erro/i.test(texto)) return "ok";
  // Sem cara de erro = mensagem positiva (verde). Só vira vermelho quando algo deu errado.
  if (!/n[aã]o |falha|erro|inv[aá]lid|tente|preencha|confira|obrigat|precisa|expirad|negad|incorret|ainda n[aã]o|j[aá] (est[aá]|existe|foi)|indispon|sem permiss/i.test(texto)) return "ok";
  return "erro";
}

/** Aviso flutuante que confirma ações do painel (salvou, enviou, deu erro). */
export function AvisoProvider({ children }: { children: React.ReactNode }) {
  const [item, setItem] = useState<Item | null>(null);
  const [saindo, setSaindo] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seq = useRef(0);

  const mostra = useCallback((texto: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (!texto) return;
    const tipo = tipoDe(texto);
    setSaindo(false);
    setItem({ id: ++seq.current, texto, tipo });
    if (tipo !== "carregando") {
      timer.current = setTimeout(() => setSaindo(true), tipo === "ok" ? 3500 : 7000);
    }
  }, []);

  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(() => setItem(null), 250);
    return () => clearTimeout(t);
  }, [saindo]);

  return (
    <AvisoCtx.Provider value={mostra}>
      {children}
      {item && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-3 md:top-4 md:justify-end md:px-6" role="status" aria-live="polite">
          <div
            key={item.id}
            className={`pointer-events-auto flex max-w-md items-start gap-3 rounded-2xl border bg-white/95 px-4 py-3 text-sm font-semibold shadow-xl backdrop-blur-md transition duration-200 ${saindo ? "-translate-y-2 opacity-0" : item.tipo === "carregando" ? "" : "p-entra"} ${item.tipo === "erro" ? "border-red-200" : item.tipo === "ok" ? "border-emerald-200 bg-emerald-50/95 shadow-emerald-900/10" : "border-zinc-200"}`}
          >
            <span className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-white ${item.tipo === "ok" ? "bg-emerald-500" : item.tipo === "erro" ? "bg-red-500" : "bg-[#0A5CFF]"}`}>
              {item.tipo === "ok" && (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
              )}
              {item.tipo === "erro" && <span className="text-xs font-extrabold">!</span>}
              {item.tipo === "carregando" && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            </span>
            <span className={`min-w-0 break-words pt-0.5 ${item.tipo === "erro" ? "text-red-700" : item.tipo === "ok" ? "text-emerald-800" : "text-zinc-800"}`}>{item.texto}</span>
            {item.tipo !== "carregando" && (
              <button onClick={() => setSaindo(true)} aria-label="Fechar" className="-mr-1 ml-1 text-zinc-400 hover:text-zinc-700">×</button>
            )}
          </div>
        </div>
      )}
    </AvisoCtx.Provider>
  );
}

/** Igual ao useState de mensagem, mas também mostra o aviso flutuante. */
export function useMsg(): [string, (m: string) => void] {
  const [msg, setLocal] = useState("");
  const aviso = useAviso();
  const set = useCallback(
    (m: string) => {
      setLocal(m);
      aviso(m);
    },
    [aviso],
  );
  return [msg, set];
}
