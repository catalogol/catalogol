import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { Trilho } from "./Trilho";

export type CartaoSecao = { nome: string; href: string; img?: string | null };

/** Cartão com imagem de fundo (ou degradê na cor da loja quando ainda não há imagem). */
function Cartao({ c, cor, adapta = false }: { c: CartaoSecao; cor: string; adapta?: boolean }) {
  // adapta: o cartão assume a proporção da arte enviada (sem cortar); sem arte, volta ao 8:5.
  const livre = adapta && !!c.img;
  return (
    <Link href={c.href} className={`group relative block ${livre ? "self-start" : "aspect-[8/5]"} w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl sm:w-[31.5%] lg:w-[31.8%]`} style={{ background: `linear-gradient(135deg, ${cor}, #111)` }}>
      {c.img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.img} alt={c.nome} loading="lazy" className={`w-full transition duration-300 group-hover:scale-105 ${livre ? "block h-auto" : "h-full object-cover"}`} />
      )}
      {!c.img && <span className="absolute inset-0 flex items-center justify-center px-3 text-center text-base font-extrabold uppercase tracking-wide text-white">{c.nome}</span>}
    </Link>
  );
}

export function Ligas({ itens, cor }: { itens: CartaoSecao[]; cor: string }) {
  if (itens.length === 0) return null;
  return (
    <section className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ligas</h2>
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <p className="mt-1 text-sm text-zinc-500">Escolha o campeonato e veja todos os times.</p>
      <div className="mt-4">
        <Trilho cor={cor}>{itens.map((c) => <Cartao key={c.nome} c={c} cor={cor} />)}</Trilho>
      </div>
    </section>
  );
}

/** Ícone redondo com o nome embaixo (lojas de outros nichos). Centraliza quando cabe e rola quando não cabe. */
function CartaoRedondo({ c, cor }: { c: CartaoSecao; cor: string }) {
  return (
    <Link href={c.href} className="group block w-[34%] shrink-0 snap-start text-center first:ml-auto last:mr-auto sm:w-[19%] lg:w-[14%]">
      <span className="mx-auto block aspect-square w-full overflow-hidden rounded-full" style={{ background: `linear-gradient(135deg, ${cor}, #111)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {c.img && <img src={c.img} alt={c.nome} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />}
      </span>
      <span className="mt-2 block text-sm font-bold uppercase tracking-wide">{c.nome}</span>
    </Link>
  );
}

export function PorCategoria({ itens, cor, redondo = false }: { itens: CartaoSecao[]; cor: string; redondo?: boolean }) {
  if (itens.length === 0) return null;
  return (
    <section className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Compre por Categoria</h2>
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <p className="mt-1 text-sm text-zinc-500">Separamos diversas coleções de produtos para você.</p>
      <div className="mt-4">
        <Trilho cor={cor}>{itens.map((c) => (redondo ? <CartaoRedondo key={c.nome} c={c} cor={cor} /> : <Cartao key={c.nome} c={c} cor={cor} adapta />))}</Trilho>
      </div>
    </section>
  );
}

/** "Escolha por peça": ícones redondos com o nome embaixo (lojas de outros nichos). */
export function PorPeca({ itens, cor }: { itens: CartaoSecao[]; cor: string }) {
  if (itens.length === 0) return null;
  return (
    <section className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Escolha por Peça</h2>
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <div className="mt-4">
        <Trilho cor={cor}>{itens.map((c) => <CartaoRedondo key={c.nome} c={c} cor={cor} />)}</Trilho>
      </div>
    </section>
  );
}
