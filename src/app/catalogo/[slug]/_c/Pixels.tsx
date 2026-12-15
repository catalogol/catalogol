"use client";
import Script from "next/script";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { rastreia, type Pixels as Cfg } from "@/lib/pixel";
import AvisoCookies from "./AvisoCookies";

declare global {
  interface Window {
    __pixels?: Cfg;
  }
}

function Eventos({ cfg }: { cfg: Cfg }) {
  const caminho = usePathname();
  const busca = useSearchParams().get("q");
  const primeira = useRef(true);

  // Torna a configuração visível para o resto do site (AddToCart, compra, etc.).
  useEffect(() => {
    window.__pixels = cfg;
  }, [cfg]);

  useEffect(() => {
    // Na primeira carga os scripts ainda estão baixando: damos um instante para o PageView não se perder.
    const t = setTimeout(() => rastreia("PageView"), primeira.current ? 800 : 0);
    primeira.current = false;
    return () => clearTimeout(t);
  }, [caminho]);

  useEffect(() => {
    if (busca) setTimeout(() => rastreia("Search", { busca }), 800);
  }, [busca]);

  // Clique em qualquer link de WhatsApp = contato.
  useEffect(() => {
    const clique = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a[href*='wa.me'], a[href*='api.whatsapp.com']");
      if (a) rastreia("Contact");
    };
    document.addEventListener("click", clique, true);
    return () => document.removeEventListener("click", clique, true);
  }, []);

  return null;
}

/** Instala os pixels configurados pelo lojista e dispara PageView, Search e Contact. Não aparece na tela. */
export default function Pixels({ cfg, slug, nome }: { cfg: Cfg; slug: string; nome: string }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const le = () => { try { setOk(localStorage.getItem(`cookies-${slug}`) === "sim"); } catch { setOk(false); } };
    le();
    window.addEventListener("cookies-escolha", le);
    return () => window.removeEventListener("cookies-escolha", le);
  }, [slug]);
  const temPixel = !!(cfg.meta || cfg.tiktok || cfg.ga4 || cfg.gtm || cfg.ads);
  if (!temPixel) return null;
  if (!ok) return <AvisoCookies slug={slug} nome={nome} />;
  const gtagId = cfg.ga4 ?? cfg.ads;
  return (
    <>
      {cfg.meta && (
        <Script id="px-meta" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${cfg.meta}');`}</Script>
      )}
      {cfg.tiktok && (
        <Script id="px-tiktok" strategy="afterInteractive">{`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${cfg.tiktok}');}(window,document,'ttq');`}</Script>
      )}
      {gtagId && (
        <>
          <Script id="px-gtag-src" src={`https://www.googletagmanager.com/gtag/js?id=${gtagId}`} strategy="afterInteractive" />
          <Script id="px-gtag" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());${cfg.ga4 ? `gtag('config','${cfg.ga4}',{send_page_view:false});` : ""}${cfg.ads ? `gtag('config','${cfg.ads}');` : ""}`}</Script>
        </>
      )}
      {cfg.gtm && (
        <Script id="px-gtm" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${cfg.gtm}');`}</Script>
      )}
      <Suspense fallback={null}>
        <Eventos cfg={cfg} />
      </Suspense>
    </>
  );
}
