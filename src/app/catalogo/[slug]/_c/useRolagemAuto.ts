"use client";
import { useEffect, type RefObject } from "react";

const VELOCIDADE = 36; // pixels por segundo

/**
 * Rolagem automática em loop de uma fileira horizontal. A fileira precisa ter o conteúdo duplicado
 * dentro de um elemento com data-copia. Pausa com o mouse em cima ou ao tocar/arrastar.
 */
export function useRolagemAuto(ref: RefObject<HTMLDivElement | null>, auto: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !auto || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let pos = el.scrollLeft;
    let ultimo = 0;
    let pausadoAte = 0;
    let visivel = true;
    let raf = 0;
    const pausa = (ms: number) => (pausadoAte = performance.now() + ms);

    const obs = new IntersectionObserver(([e]) => (visivel = e.isIntersecting));
    obs.observe(el);

    const passo = (t: number) => {
      raf = requestAnimationFrame(passo);
      const dt = Math.min(0.1, (t - ultimo) / 1000);
      ultimo = t;
      if (!visivel || t < pausadoAte) {
        pos = el.scrollLeft;
        return;
      }
      const copia = el.querySelector<HTMLElement>("[data-copia]")?.firstElementChild as HTMLElement | null;
      const primeiro = el.firstElementChild as HTMLElement | null;
      if (!copia || !primeiro) return;
      const periodo = copia.offsetLeft - primeiro.offsetLeft; // largura de uma volta completa
      if (periodo <= el.clientWidth) return; // cabe tudo na tela: não precisa rodar
      if (Math.abs(el.scrollLeft - pos) > 2) pos = el.scrollLeft; // alguém mexeu (seta/arrasto)
      pos += VELOCIDADE * dt;
      if (pos >= periodo) pos -= periodo;
      el.scrollLeft = pos;
    };
    raf = requestAnimationFrame(passo);

    const entra = () => pausa(1e9);
    const sai = () => pausa(1500);
    const toca = () => pausa(4000);
    el.addEventListener("mouseenter", entra);
    el.addEventListener("mouseleave", sai);
    el.addEventListener("touchstart", toca, { passive: true });
    el.addEventListener("touchend", toca, { passive: true });
    el.addEventListener("wheel", toca, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      obs.disconnect();
      el.removeEventListener("mouseenter", entra);
      el.removeEventListener("mouseleave", sai);
      el.removeEventListener("touchstart", toca);
      el.removeEventListener("touchend", toca);
      el.removeEventListener("wheel", toca);
    };
  }, [ref, auto]);

}
