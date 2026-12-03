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

/** Banner avulso, espalhado entre as seções da home. */
export function BannerFaixa({ b }: { b: Banner }) {
  const img = <BannerImg b={b} />;
  return <div className="overflow-hidden rounded-3xl bg-zinc-100">{b.link ? <Link href={b.link}>{img}</Link> : img}</div>;
}
