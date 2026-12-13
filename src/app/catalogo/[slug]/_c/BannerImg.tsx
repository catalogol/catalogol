import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import type { Banner } from "@/lib/loja";

/** Imagem de banner: usa a versão mobile se existir. A altura acompanha a proporção da arte, sem cortar em nenhum tamanho de tela. */
export function BannerImg({ b, cheio = false, eager = false }: { b: Banner; cheio?: boolean; eager?: boolean }) {
  if (b.tipo === "texto") return <BannerTexto b={b} />;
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
  if (b.tipo === "texto") return <BannerTexto b={b} />;
  const img = <BannerImg b={b} />;
  const cheio = (b.modo ?? padrao) === "tela_cheia";
  return (
    <div className={cheio ? "relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-zinc-100" : "overflow-hidden rounded-3xl bg-zinc-100"}>
      {b.link ? <Link href={b.link}>{img}</Link> : img}
    </div>
  );
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Cartão de texto no lugar do banner: etiqueta pequena, título grande, descrição e até 2 botões. */
export function BannerTexto({ b }: { b: Banner }) {
  const fundo = b.fundo && HEX.test(b.fundo) ? b.fundo : "#0d0d0f";
  const cor = b.corTexto && HEX.test(b.corTexto) ? b.corTexto : "#ffffff";
  const botoes = (b.botoes ?? []).filter((x) => x.texto?.trim()).slice(0, 2);
  return (
    <div className="rounded-3xl px-6 py-10 sm:px-12 sm:py-14" style={{ background: fundo, color: cor }}>
      <div className="max-w-2xl">
        {b.etiqueta?.trim() && <p className="text-xs font-bold uppercase tracking-[0.18em] opacity-70">{b.etiqueta}</p>}
        {b.titulo?.trim() && <h2 className="mt-3 text-3xl font-black leading-tight sm:text-5xl">{b.titulo}</h2>}
        {b.descricao?.trim() && <p className="mt-4 text-sm leading-relaxed opacity-70 sm:text-base">{b.descricao}</p>}
        {botoes.length > 0 && (
          <div className="mt-6 flex flex-wrap gap-3">
            {botoes.map((x, k) => {
              const estilo = k === 0 ? { background: cor, color: fundo, border: `2px solid ${cor}` } : { background: "transparent", color: cor, border: `2px solid ${cor}` };
              const cls = "inline-block rounded-full px-6 py-3 text-sm font-bold transition hover:opacity-85";
              return x.link?.trim() ? (
                <Link key={k} href={x.link.trim()} className={cls} style={estilo}>{x.texto}</Link>
              ) : (
                <span key={k} className={cls} style={estilo}>{x.texto}</span>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
