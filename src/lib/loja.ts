import { cache } from "react";
import { supabasePublico } from "@/lib/supabase/public";
import { achaTime, type Time } from "@/lib/times";
import { slugify } from "@/lib/format";

export type Banner = { url: string; link?: string };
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
  personalizacao_ativa: boolean;
  personalizacao_valor: number;
};

export const getLoja = cache(async (slug: string): Promise<Loja | null> => {
  const { data } = await supabasePublico()
    .from("lojas")
    .select("id,slug,nome,logo_url,cor_principal,cor_secundaria,whatsapp,slogan,aviso,banners,banner_modo,personalizacao_ativa,personalizacao_valor")
    .eq("slug", slug)
    .maybeSingle();
  if (!data) return null;
  return { ...data, banners: Array.isArray(data.banners) ? data.banners : [] } as Loja;
});

/** Texto branco ou preto, conforme a cor de fundo. */
export function textoSobre(hex: string): string {
  const h = hex.replace("#", "");
  if (h.length !== 6) return "#fff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111" : "#fff";
}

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
