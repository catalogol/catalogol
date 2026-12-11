"use client";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { lerVitrine } from "@/lib/padroes";

export type Modo = "catalogo" | "site" | "ambos";

export const MODOS: { id: Modo; titulo: string; texto: string }[] = [
  { id: "catalogo", titulo: "Catálogo", texto: "O cliente monta o pedido e combina o pagamento com você pelo WhatsApp." },
  { id: "site", titulo: "Site", texto: "O cliente paga direto na loja, por Pix ou cartão. Precisa conectar o Mercado Pago ou a InfinitePay." },
  { id: "ambos", titulo: "Os dois na mesma loja", texto: "O cliente escolhe: pagar na loja ou combinar pelo WhatsApp." },
];

/** Lê o modo atual e grava o novo sem perder o resto da configuração visual da loja. */
export async function salvaModoVenda(db: SupabaseClient, lojaId: string, modo: Modo): Promise<boolean> {
  const { data } = await db.from("lojas").select("vitrine").eq("id", lojaId).maybeSingle();
  const atual = (data?.vitrine && typeof data.vitrine === "object" ? data.vitrine : {}) as Record<string, unknown>;
  const { error } = await db.from("lojas").update({ vitrine: { ...atual, modoVenda: modo } }).eq("id", lojaId);
  return !error;
}

/** Mostra ou esconde o WhatsApp da loja em todo o site, sem perder o resto da configuração. */
export async function salvaMostrarWhats(db: SupabaseClient, lojaId: string, mostrar: boolean): Promise<boolean> {
  const { data } = await db.from("lojas").select("vitrine").eq("id", lojaId).maybeSingle();
  const atual = (data?.vitrine && typeof data.vitrine === "object" ? data.vitrine : {}) as Record<string, unknown>;
  const { error } = await db.from("lojas").update({ vitrine: { ...atual, mostrarWhats: mostrar } }).eq("id", lojaId);
  return !error;
}

export const JA_VENDE: { id: string; titulo: string; texto: string }[] = [
  { id: "instagram", titulo: "Vendo pelo Instagram", texto: "Ex.: Instagram, Facebook, TikTok" },
  { id: "whatsapp", titulo: "Vendo pelo WhatsApp", texto: "Ex.: lista de clientes, grupos, status" },
  { id: "plataforma", titulo: "Vendo por outra plataforma", texto: "Ex.: Shopify, Nuvemshop, Tray, Wix" },
  { id: "comecando", titulo: "Ainda não vendo, estou começando", texto: "Tudo bem, a gente te guia desde o início" },
];

export async function salvaJaVende(db: SupabaseClient, lojaId: string, itens: string[]): Promise<boolean> {
  const { data } = await db.from("lojas").select("vitrine").eq("id", lojaId).maybeSingle();
  const atual = (data?.vitrine && typeof data.vitrine === "object" ? data.vitrine : {}) as Record<string, unknown>;
  const { error } = await db.from("lojas").update({ vitrine: { ...atual, jaVende: itens } }).eq("id", lojaId);
  return !error;
}

export function EscolhaJaVende({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  const alterna = (id: string) => onChange(id === "comecando" ? (valor.includes(id) ? [] : [id]) : valor.includes(id) ? valor.filter((x) => x !== id) : [...valor.filter((x) => x !== "comecando"), id]);
  return (
    <div className="space-y-3">
      {JA_VENDE.map((m) => {
        const on = valor.includes(m.id);
        return (
          <button key={m.id} type="button" onClick={() => alterna(m.id)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${on ? "border-[#0A5CFF] bg-[#0A5CFF]/5 ring-2 ring-[#0A5CFF]/20" : "border-zinc-200 bg-white hover:border-zinc-400"}`}>
            <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded border-2 text-[11px] font-black text-white ${on ? "border-[#0A5CFF] bg-[#0A5CFF]" : "border-zinc-300"}`}>{on && "✓"}</span>
            <span><span className="block text-[15px] font-bold">{m.titulo}</span><span className="mt-0.5 block text-sm text-zinc-500">{m.texto}</span></span>
          </button>
        );
      })}
    </div>
  );
}

export type Origem = "estoque" | "dropshipping" | "ambos";
export const ORIGENS: { id: Origem; titulo: string; texto: string }[] = [
  { id: "estoque", titulo: "Tenho os produtos em estoque", texto: "Compro ou produzo e eu mesmo envio ao cliente." },
  { id: "dropshipping", titulo: "Dropshipping", texto: "Um fornecedor guarda o produto e envia direto ao cliente." },
  { id: "ambos", titulo: "Os dois", texto: "Parte em estoque próprio, parte enviada pelo fornecedor." },
];

export async function salvaOrigem(db: SupabaseClient, lojaId: string, o: Origem): Promise<boolean> {
  const { data } = await db.from("lojas").select("vitrine").eq("id", lojaId).maybeSingle();
  const atual = (data?.vitrine && typeof data.vitrine === "object" ? data.vitrine : {}) as Record<string, unknown>;
  const { error } = await db.from("lojas").update({ vitrine: { ...atual, origemProdutos: o } }).eq("id", lojaId);
  return !error;
}

export function EscolhaOrigem({ valor, onChange }: { valor: Origem | null; onChange: (o: Origem) => void }) {
  return (
    <div className="space-y-3">
      {ORIGENS.map((m) => (
        <button key={m.id} type="button" onClick={() => onChange(m.id)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${valor === m.id ? "border-[#0A5CFF] bg-[#0A5CFF]/5 ring-2 ring-[#0A5CFF]/20" : "border-zinc-200 bg-white hover:border-zinc-400"}`}>
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${valor === m.id ? "border-[#0A5CFF]" : "border-zinc-300"}`}>{valor === m.id && <span className="h-2.5 w-2.5 rounded-full bg-[#0A5CFF]" />}</span>
          <span><span className="block text-[15px] font-bold">{m.titulo}</span><span className="mt-0.5 block text-sm text-zinc-500">{m.texto}</span></span>
        </button>
      ))}
    </div>
  );
}

export async function lerModoVenda(db: SupabaseClient, lojaId: string): Promise<Modo> {
  const { data } = await db.from("lojas").select("vitrine").eq("id", lojaId).maybeSingle();
  return lerVitrine(data?.vitrine).modoVenda;
}

export function EscolhaModo({ valor, onChange }: { valor: Modo; onChange: (m: Modo) => void }) {
  return (
    <div className="space-y-3">
      {MODOS.map((m) => (
        <button key={m.id} type="button" onClick={() => onChange(m.id)} className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${valor === m.id ? "border-[#0A5CFF] bg-[#0A5CFF]/5 ring-2 ring-[#0A5CFF]/20" : "border-zinc-200 bg-white hover:border-zinc-400"}`}>
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${valor === m.id ? "border-[#0A5CFF]" : "border-zinc-300"}`}>{valor === m.id && <span className="h-2.5 w-2.5 rounded-full bg-[#0A5CFF]" />}</span>
          <span><span className="block text-[15px] font-bold">{m.titulo}</span><span className="mt-0.5 block text-sm text-zinc-500">{m.texto}</span></span>
        </button>
      ))}
    </div>
  );
}

export function useModo(inicial: Modo = "ambos") {
  return useState<Modo>(inicial);
}
