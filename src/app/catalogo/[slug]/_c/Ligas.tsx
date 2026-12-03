import Link from "next/link";
import { IMG_LIGAS } from "@/lib/padroes";
import { Trilho } from "./Trilho";

export type CartaoSecao = { nome: string; href: string; img?: string | null };

/** Cartão com imagem de fundo (ou degradê na cor da loja quando ainda não há imagem). */
function Cartao({ c, cor }: { c: CartaoSecao; cor: string }) {
  return (
    <Link href={c.href} className="group relative block aspect-[2.15/1] w-[82%] shrink-0 snap-start overflow-hidden rounded-2xl sm:w-[31.5%] lg:w-[31.8%]" style={{ background: `linear-gradient(135deg, ${cor}, #111)` }}>
      {c.img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.img} alt={c.nome} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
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
        <Trilho cor={cor}>{itens.map((c) => <Cartao key={c.nome} c={{ ...c, img: c.img ?? IMG_LIGAS[c.nome] }} cor={cor} />)}</Trilho>
      </div>
    </section>
  );
}

export function PorCategoria({ itens, cor }: { itens: CartaoSecao[]; cor: string }) {
  if (itens.length === 0) return null;
  return (
    <section className="scroll-mt-24">
      <div className="flex items-center gap-4">
        <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Compre por Categoria</h2>
        <span className="h-px flex-1 bg-zinc-200" />
      </div>
      <p className="mt-1 text-sm text-zinc-500">Separamos diversas coleções de produtos para você.</p>
      <div className="mt-4">
        <Trilho cor={cor}>{itens.map((c) => <Cartao key={c.nome} c={c} cor={cor} />)}</Trilho>
      </div>
    </section>
  );
}
