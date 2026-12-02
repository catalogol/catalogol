import { TIPOS_RECEBE, type ItemRecebe } from "@/lib/padroes";

const ICONES: Record<string, React.ReactNode> = {
  pronta: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  full: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  catalogo: <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />,
};
const CORES: Record<string, string> = { pronta: "#16a34a", full: "#ea7a0c", catalogo: "#16a34a" };

/** "Como você recebe": só mostra os tipos de envio que o lojista trabalha. */
export default function ComoRecebe({ itens }: { itens: ItemRecebe[] }) {
  const lista = TIPOS_RECEBE.filter((t) => itens.some((i) => i.tipo === t.tipo)).map((t) => ({ ...t, texto: itens.find((i) => i.tipo === t.tipo)?.texto?.trim() || t.texto }));
  if (lista.length === 0) return null;
  const grade = lista.length === 1 ? "max-w-md" : lista.length === 2 ? "sm:grid-cols-2 max-w-3xl" : "sm:grid-cols-3";
  return (
    <section className="py-2 text-center">
      <h2 className="text-sm font-extrabold uppercase tracking-[0.2em]">Como você recebe</h2>
      {lista.length > 1 && <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500">Tem mais de um jeito de comprar aqui, e cada um chega num prazo. Escolha o que faz sentido pra você.</p>}
      <div className={`mx-auto mt-6 grid gap-3 text-left ${grade}`}>
        {lista.map((t) => (
          <div key={t.tipo} className="rounded-2xl border bg-zinc-50 p-5" style={{ borderColor: t.tipo === "full" ? "#f9d7b0" : "#e4e4e7" }}>
            <p className="flex items-center gap-2 font-extrabold" style={{ color: t.tipo === "full" ? CORES.full : undefined }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={CORES[t.tipo]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{ICONES[t.tipo]}</svg>
              {t.titulo}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-zinc-600">{t.texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
