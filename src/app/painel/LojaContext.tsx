"use client";
import { createContext, useContext } from "react";
import type { supabaseBrowser } from "@/lib/supabase/browser";

export type LojaPainel = {
  id: string;
  slug: string;
  nome: string;
  logo_url: string | null;
  cor_principal: string;
  whatsapp: string | null;
  ativa: boolean;
  em_desenvolvimento?: boolean;
  plano: string;
  pago_ate: string | null;
  banners: unknown;
  dono_nome?: string | null;
};

export type Ctx = {
  loja: LojaPainel;
  email: string;
  db: ReturnType<typeof supabaseBrowser>;
  recarrega: () => Promise<void>;
};

export const LojaCtx = createContext<Ctx | null>(null);

export function useLoja(): Ctx {
  const c = useContext(LojaCtx);
  if (!c) throw new Error("useLoja fora do painel");
  return c;
}
