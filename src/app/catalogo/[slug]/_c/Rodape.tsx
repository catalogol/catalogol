import Link from "@/app/catalogo/[slug]/_c/LinkLeve";
import IconeWhats from "./IconeWhats";

type Item = { nome: string; href: string };

const colunaTitulo = "text-xs font-extrabold uppercase tracking-[0.18em] text-white/50";
const linkCls = "block py-1 text-sm text-white/80 hover:text-white";

type Empresa = { razao: string; cnpj: string; email: string; endereco: string };

export default function Rodape({ slug, nome, whats, ligas, extras = [], empresa }: { slug: string; nome: string; whats: string | null; ligas: Item[]; extras?: { id: string; t: string }[]; empresa?: Empresa }) {
  const base = `/catalogo/${slug}`;
  const zap = whats ? `https://wa.me/${whats}` : null;
  return (
    <footer className="mt-12 bg-[#0d0d0f] text-white">
      <div className="mx-auto w-full max-w-[2200px] px-4 py-10 lg:px-10 xl:px-14">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-1">
            <p className="text-lg font-extrabold">{nome}</p>
            <p className="mt-2 text-sm leading-relaxed text-white/70">{whats ? "Envio para todo o Brasil com rastreio · atendimento humano no WhatsApp." : "Envio para todo o Brasil com rastreio."}</p>
            <p className="mt-2 text-xs text-white/50">Seg a Sáb, 08h às 18h</p>
            {zap && (
              <a href={zap} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#25d366] px-5 py-2.5 text-sm font-bold text-white">
                <IconeWhats tamanho={20} />
                Atendimento no WhatsApp
              </a>
            )}
          </div>
          <div>
            <p className={colunaTitulo}>Institucional</p>
            <div className="mt-3">
              <Link className={linkCls} href={`${base}/informacoes#sobre`}>Sobre a loja</Link>
              <Link className={linkCls} href={`${base}/informacoes#trocas`}>Trocas e devoluções</Link>
              <Link className={linkCls} href={`${base}/informacoes#prazo`}>Prazo de entrega</Link>
              <Link className={linkCls} href={`${base}/informacoes#pagamento`}>Formas de pagamento</Link>
              <Link className={linkCls} href={`${base}/informacoes#privacidade`}>Política de privacidade</Link>
              <Link className={linkCls} href={`${base}/informacoes#termos`}>Termos de uso</Link>
              <Link className={linkCls} href={`${base}/informacoes#cookies`}>Política de cookies</Link>
              {extras.map((e) => <Link key={e.id} className={linkCls} href={`${base}/informacoes#${e.id}`}>{e.t}</Link>)}
            </div>
          </div>
          {ligas.length > 0 && (
            <div>
              <p className={colunaTitulo}>Categorias</p>
              <div className="mt-3">{ligas.map((l) => <Link key={l.nome} className={linkCls} href={l.href}>{l.nome}</Link>)}</div>
            </div>
          )}
          <div>
            <p className={colunaTitulo}>Comprar</p>
            <div className="mt-3">
              <Link className={linkCls} href={`${base}/carrinho`}>Meu carrinho</Link>
              <Link className={linkCls} href={`${base}/rastreio`}>Rastrear pedido</Link>
              <Link className={linkCls} href={`${base}#duvidas`}>Tirar dúvidas</Link>
            </div>
            <p className={`${colunaTitulo} mt-6`}>Atendimento</p>
            <div className="mt-3">{zap && <a className={linkCls} href={zap} target="_blank" rel="noopener noreferrer">Fale conosco</a>}</div>
          </div>
          <div>
            <p className={colunaTitulo}>Formas de pagamento</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-lg px-3 py-1.5 text-xs font-bold" style={{ background: "rgba(255,255,255,.10)" }}>PIX</span>
              <span className="rounded-lg px-3 py-1.5 text-xs font-bold" style={{ background: "rgba(255,255,255,.10)" }}>Cartão de crédito</span>
            </div>
            <ul className="mt-6 space-y-1.5 text-xs text-white/70">
              <li>✓ Loja verificada</li>
              <li>✓ Site seguro (SSL)</li>
              <li>✓ Compra garantida</li>
            </ul>
          </div>
        </div>
        {empresa && (empresa.razao || empresa.cnpj || empresa.email || empresa.endereco) && (
          <p className="mt-10 text-center text-xs leading-relaxed text-white/60">
            {[empresa.razao, empresa.cnpj && `CNPJ ${empresa.cnpj}`, empresa.endereco, empresa.email].filter(Boolean).join(" · ")}
          </p>
        )}
        <p className={`${empresa && (empresa.razao || empresa.cnpj || empresa.email || empresa.endereco) ? "mt-4" : "mt-10"} border-t border-white/10 pt-5 text-center text-xs text-white/40`}>© {new Date().getFullYear()} {nome} — Todos os direitos reservados · Feito com Catalogol</p>
      </div>
    </footer>
  );
}
