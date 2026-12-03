import Link from "next/link";
import type { Banner } from "@/lib/loja";

/** Imagem de banner: usa a versão mobile se existir. A altura acompanha a proporção da arte, sem cortar em nenhum tamanho de tela. */
export function BannerImg({ b, cheio = false, eager = false }: { b: Banner; cheio?: boolean; eager?: boolean }) {
  return (
    <picture>
      {b.mobile && <source media="(max-width: 639px)" srcSet={b.mobile} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={b.url} alt="" className="block h-auto w-full" loading={eager ? "eager" : "lazy"} />
    </picture>
  );
}

/** Banner avulso, espalhado entre as seções da home. Cada banner escolhe se é pequeno (dentro do site) ou tela inteira. */
export function BannerFaixa({ b, padrao = "contido" }: { b: Banner; padrao?: "contido" | "tela_cheia" }) {
  const img = <BannerImg b={b} />;
  const cheio = (b.modo ?? padrao) === "tela_cheia";
  return (
    <div className={cheio ? "relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-zinc-100" : "overflow-hidden rounded-3xl bg-zinc-100"}>
      {b.link ? <Link href={b.link}>{img}</Link> : img}
    </div>
  );
}
