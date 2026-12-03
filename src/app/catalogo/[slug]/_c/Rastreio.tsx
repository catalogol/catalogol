"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { idVisitante } from "@/lib/visitante";
import type { ItemPedido } from "../produto/[id]/AdicionaAoPedido";

/** Métricas anônimas para o lojista: quem está online, produtos vistos e carrinhos que ficaram para trás. Não mostra nada na tela. */
export default function Rastreio({ lojaId, slug }: { lojaId: string; slug: string }) {
  const caminho = usePathname();

  // Online agora (Realtime Presence: não grava nada no banco).
  useEffect(() => {
    const sb = supabaseBrowser();
    const canal = sb.channel(`online:${lojaId}`, { config: { presence: { key: idVisitante() } } });
    canal.subscribe((st: string) => {
      if (st === "SUBSCRIBED") canal.track({ desde: Date.now() });
    });
    return () => {
      sb.removeChannel(canal);
    };
  }, [lojaId]);

  // Produto visto (uma vez por visita ao produto).
  useEffect(() => {
    const m = caminho.match(/\/produto\/([0-9a-f-]{36})/i);
    if (!m) return;
    try {
      const k = `catalogol:visto:${m[1]}`;
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, "1");
    } catch {}
    supabaseBrowser().rpc("registra_view", { p_loja: lojaId, p_produto: m[1] }).then(() => {}, () => {});
  }, [caminho, lojaId]);

  // Carrinho: guarda uma cópia para saber se foi abandonado.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | undefined;
    const envia = () => {
      try {
        const itens: ItemPedido[] = JSON.parse(localStorage.getItem(`catalogol:pedido:${slug}`) ?? "[]");
        const total = itens.reduce((s, i) => s + (i.preco ?? 0) * i.qtd, 0);
        supabaseBrowser()
          .rpc("salva_carrinho", { p_loja: lojaId, p_visitante: idVisitante(), p_itens: itens.map((i) => ({ id: i.id, nome: i.nome, tamanho: i.tamanho, qtd: i.qtd, preco: i.preco })), p_total: total })
          .then(() => {}, () => {});
      } catch {}
    };
    const agenda = () => {
      clearTimeout(t);
      t = setTimeout(envia, 2500);
    };
    window.addEventListener("catalogol:pedido", agenda);
    return () => {
      clearTimeout(t);
      window.removeEventListener("catalogol:pedido", agenda);
    };
  }, [lojaId, slug]);

  return null;
}
