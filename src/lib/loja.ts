import { cache } from "react";
import { supabasePublico } from "@/lib/supabase/public";
import { achaTime, type Time } from "@/lib/times";
import { slugify } from "@/lib/format";
import type { ItemRecebe, PerguntaFaq } from "@/lib/padroes";

export type Banner = { url: string; mobile?: string; link?: string; posicao?: "topo" | "meio" | "fim" };
export type Loja = {
  id: string;
  slug: string;
  nome: string;
  logo_url: string | null;
  cor_principal: string;
  cor_secundaria: string;
  whatsapp: string | null;
  slogan: string | null;
  aviso: string | null;
  banners: Banner[];
  banner_modo: "contido" | "tela_cheia";
  header_cor: string;
  recebe: ItemRecebe[];
  faq: PerguntaFaq[] | null;
  personalizacao_ativa: boolean;
  personalizacao_valor: number;
};

export const getLoja = cache(async (slug: string): Promise<Loja | null> => {
  const { data } = await supabasePublico()
    .from("lojas")
    .select("id,slug,nome,logo_url,cor_principal,cor_secundaria,whatsapp,slogan,aviso,banners,banner_modo,header_cor,recebe,faq,personalizacao_ativa,personalizacao_valor")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  return { ...data, banners: Array.isArray(data.banners) ? data.banners : [], recebe: Array.isArray(data.recebe) ? data.recebe : [], faq: Array.isArray(data.faq) ? data.faq : null } as Loja;
});

export { textoSobre } from "@/lib/cores";

/** Chave estável de um time (a mesma usada para guardar escudos enviados pelo admin). */
export function chaveTime(nome: string): string {
  return achaTime(nome)?.slug ?? slugify(nome);
}

export type TimeNaLoja = { nome: string; chave: string; liga: string; img: string | null };

/** Escudos enviados pelo admin (sobrepõem os padrões). */
export const getEscudosExtra = cache(async (): Promise<Record<string, string>> => {
  const { data } = await supabasePublico().from("escudos_extra").select("slug,url");
  return Object.fromEntries((data ?? []).map((e) => [e.slug, e.url]));
});

export function resolveTime(nomeProduto: string, extras: Record<string, string>): TimeNaLoja {
  const t: Time | null = achaTime(nomeProduto);
  const chave = t?.slug ?? slugify(nomeProduto);
  return { nome: t?.nome ?? nomeProduto, chave, liga: t?.liga ?? "Outros times", img: extras[chave] ?? t?.escudo ?? null };
}
