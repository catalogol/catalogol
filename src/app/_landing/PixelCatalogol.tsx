"use client";
import { useEffect } from "react";
import { trackPlataforma } from "@/lib/pixel-plataforma";

/** Pixel da Meta do Catalogol. Dispara PageView e Lead (clique em "Quero minha loja" / planos). Não aparece na tela. */
export default function PixelCatalogol() {
  useEffect(() => {
    trackPlataforma("PageView");
    const clique = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href*='/entrar?modo=criar'], a[href*='/assinar']") as HTMLAnchorElement | null;
      if (!a) return;
      const plano = new URL(a.href, window.location.origin).searchParams.get("plano");
      trackPlataforma("Lead", plano ? { content_name: `plano_${plano}` } : {});
    };
    document.addEventListener("click", clique, true);
    return () => document.removeEventListener("click", clique, true);
  }, []);
  return null;
}
