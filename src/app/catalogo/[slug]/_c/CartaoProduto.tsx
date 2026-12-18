import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import { brl } from "@/lib/format";
import CompraRapida from "./CompraRapida";

export type ProdutoCard = { id: string; nome: string; preco: number | null; categoria: string | null; foto: string | null; tamanhos?: string[]; estoque?: Record<string, number> | null };

export function Estrelas({ tamanho = 13 }: { tamanho?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400" role="img" aria-label="5 estrelas">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={tamanho} height={tamanho} viewBox="0 0 24 24" fill="currentColor"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.100l6.9-.8L12 2Z" /></svg>
      ))}
    </span>
  );
}

export default function CartaoProduto({ slug, p, cor, largura, compra = false }: { slug: string; p: ProdutoCard; cor: string; largura?: string; compra?: boolean }) {
  const link = (
    <Link href={`/catalogo/${slug}/produto/${p.id}`} className={`group block ${compra ? "" : largura ?? ""}`}>
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-zinc-100">
        {p.foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.foto} alt={p.nome} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        ) : null}
        {p.categoria && (
          <span className="absolute left-2 top-2 rounded-full bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white">{p.categoria}</span>
        )}
      </div>
      <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug">{p.nome}</p>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-base font-extrabold" style={{ color: `var(--cor-preco, ${cor})` }}>
        {brl(p.preco)}
        <Estrelas tamanho={12} />
      </p>
    </Link>
  );
  if (!compra) return link;
  return (
    <div className={largura}>
      {link}
      <CompraRapida slug={slug} produto={{ id: p.id, nome: p.nome, preco: p.preco, foto: p.foto ?? undefined }} tamanhos={p.tamanhos ?? []} estoque={p.estoque} cor={cor} />
    </div>
  );
}
