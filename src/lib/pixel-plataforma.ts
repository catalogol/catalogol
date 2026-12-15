/** Pixel da Meta do próprio Catalogol (landing, cadastro e assinatura). Não confundir com os pixels das lojas dos lojistas, em pixel.ts. */
export const META_PIXEL_PLATAFORMA = "1524088446234934";

type Fbq = (...a: unknown[]) => void;
type W = Window & { fbq?: Fbq; _fbq?: Fbq; __catalogolPixel?: boolean };

/** Instala o fbevents.js e inicia o pixel do Catalogol uma única vez. */
export function iniciaPixelPlataforma() {
  if (typeof window === "undefined") return;
  const w = window as W;
  if (w.__catalogolPixel) return;
  w.__catalogolPixel = true;
  if (!w.fbq) {
    const n = function (...a: unknown[]) {
      const f = n as unknown as { callMethod?: (...x: unknown[]) => void; queue: unknown[] };
      if (f.callMethod) f.callMethod(...a);
      else f.queue.push(a);
    } as unknown as Fbq & { push: unknown; loaded: boolean; version: string; queue: unknown[] };
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    w.fbq = n;
    if (!w._fbq) w._fbq = n;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  w.fbq!("init", META_PIXEL_PLATAFORMA);
}

/** Dispara o evento só no pixel do Catalogol (trackSingle), sem vazar para o pixel de uma loja aberta na mesma sessão. */
export function trackPlataforma(evento: string, params: Record<string, unknown> = {}, eventID?: string) {
  if (typeof window === "undefined") return;
  const w = window as W;
  try {
    iniciaPixelPlataforma();
    w.fbq?.("trackSingle", META_PIXEL_PLATAFORMA, evento, params, eventID ? { eventID } : undefined);
  } catch {}
}
