"use client";
import { useEffect } from "react";
import { rastreia, type ItemEvento } from "@/lib/pixel";

/** Avisa os pixels que o cliente abriu este produto (ViewContent). */
export default function EventoProduto({ item }: { item: ItemEvento }) {
  useEffect(() => {
    const t = setTimeout(() => rastreia("ViewContent", { itens: [item] }), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);
  return null;
}
