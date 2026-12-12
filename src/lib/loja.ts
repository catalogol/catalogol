import { cache } from "react";
import { supabasePublico } from "@/lib/supabase/public";
import { achaTime, type Time } from "@/lib/times";
import { slugify } from "@/lib/format";
import { LOJA_DEMO, lerVitrine, type ConfigVitrine, type Depoimento, type ItemRecebe, type PerguntaFaq } from "@/lib/padroes";

export type BannerBotao = { texto: string; link?: string };
export type Banner = {
  url: string;
  mobile?: string;
  link?: string;
  posicao?: "topo" | "meio" | "fim";
  modo?: "contido" | "tela_cheia";
  /** "texto" = cartão de texto (etiqueta, título, descrição e até 2 botões) no lugar de uma imagem. */
  tipo?: "imagem" | "texto";
  etiqueta?: string;
  titulo?: string;
  descricao?: string;
  botoes?: BannerBotao[];
  fundo?: string;
  corTexto?: string;
};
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
  depoimentos: Depoimento[] | null;
  vitrine: ConfigVitrine;
};

const CAMPOS_BASE = "id,slug,nome,logo_url,cor_principal,cor_secundaria,whatsapp,slogan,aviso,banners,banner_modo,header_cor,recebe,faq,personalizacao_ativa,personalizacao_valor";

export const getLoja = cache(async (slug: string): Promise<Loja | null> => {
  const db = supabasePublico();
  // Colunas novas (feedbacks e seções da home). Se a migração ainda não rodou, cai para os campos antigos.
  let { data } = await db.from("lojas").select(`${CAMPOS_BASE},depoimentos,vitrine`).eq("slug", slug).maybeSingle();
  if (!data) ({ data } = await db.from("lojas").select(CAMPOS_BASE).eq("slug", slug).maybeSingle());
  if (!data) return null;
  const d = data as Record<string, unknown>;
  return {
    ...data,
    banners: Array.isArray(d.banners) ? d.banners : [],
    recebe: Array.isArray(d.recebe) ? d.recebe : [],
    faq: Array.isArray(d.faq) ? d.faq : null,
    depoimentos: Array.isArray(d.depoimentos) ? d.depoimentos : null,
    vitrine: lerVitrine(d.vitrine, slug === LOJA_DEMO, slug === LOJA_DEMO),
  } as unknown as Loja;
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
