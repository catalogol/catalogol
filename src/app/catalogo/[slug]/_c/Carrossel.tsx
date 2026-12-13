"use client";
import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { useEffect, useState } from "react";
import type { Banner } from "@/lib/loja";
import { BannerImg } from "./BannerImg";

export default function Carrossel({ banners, padrao = "contido" }: { banners: Banner[]; padrao?: "contido" | "tela_cheia" }) {
  const [i, setI] = useState(0);
  const n = banners.length;
  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setI((v) => (v + 1) % n), 5000);
    return () => clearInterval(t);
  }, [n]);
  if (n === 0) return null;
  // Cada banner escolhe o próprio tamanho. Se algum for tela inteira, a faixa ocupa a largura toda e os pequenos ficam centralizados dentro dela.
  const cheio = (b: Banner) => b.tipo !== "texto" && (b.modo ?? padrao) === "tela_cheia";
  const algumCheio = banners.some(cheio);
  const vai = (d: number) => setI((v) => (v + d + n) % n);

  return (
    <section
      className={
        algumCheio
          ? `relative left-1/2 w-screen -translate-x-1/2 overflow-hidden ${cheio(banners[0]) ? "-mt-5 bg-zinc-100 sm:-mt-8" : ""}`
          : "relative overflow-hidden rounded-3xl bg-zinc-100"
      }
    >
      <div className="flex transition-transform duration-500 ease-out" style={{ transform: `translateX(-${i * 100}%)` }}>
        {banners.map((b, k) => {
          const img = <BannerImg b={b} eager={k === 0} />;
          const conteudo = b.link && b.tipo !== "texto" ? <Link href={b.link}>{img}</Link> : img;
          return (
            <div key={(b.url || b.titulo || "") + k} className="w-full shrink-0">
              {algumCheio && !cheio(b) ? <div className="mx-auto w-full max-w-[2200px] px-4 lg:px-10 xl:px-14"><div className="overflow-hidden rounded-3xl bg-zinc-100">{conteudo}</div></div> : conteudo}
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <>
          <button style={{ background: "rgba(255,255,255,.9)" }} aria-label="Anterior" onClick={() => vai(-1)} className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-lg text-zinc-900 shadow sm:flex">‹</button>
          <button style={{ background: "rgba(255,255,255,.9)" }} aria-label="Próximo" onClick={() => vai(1)} className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-lg text-zinc-900 shadow sm:flex">›</button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((_, k) => (
              <button key={k} aria-label={`Banner ${k + 1}`} onClick={() => setI(k)} className={`h-2 rounded-full bg-white transition-all ${k === i ? "w-6" : "w-2 opacity-60"}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
