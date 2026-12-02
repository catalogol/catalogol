import Link from "next/link";
import { brl } from "@/lib/format";

export type ProdutoCard = { id: string; nome: string; preco: number | null; categoria: string | null; foto: string | null };

export default function CartaoProduto({ slug, p, cor, largura }: { slug: string; p: ProdutoCard; cor: string; largura?: string }) {
  return (
    <Link href={`/catalogo/${slug}/produto/${p.id}`} className={`group block ${largura ?? ""}`}>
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
      <p className="mt-0.5 text-base font-extrabold" style={{ color: cor }}>{brl(p.preco)}</p>
    </Link>
  );
}
