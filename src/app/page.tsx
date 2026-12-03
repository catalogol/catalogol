import Link from "next/link";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/poppins/800.css";
import { Nav } from "./_landing/Nav";
import { Passos } from "./_landing/Passos";
import { Simulador } from "./_landing/Simulador";
import { Faq } from "./_landing/Faq";
import { Reveal } from "./_landing/Reveal";
import { Spot } from "./_landing/Spot";
import { ASSINAR_HREF, DEMO_HREF, PRECO_ANUAL, PRECO_MENSAL } from "./_landing/config";

export const metadata = {
  title: "Catalogol — o catálogo de camisas de time que vende no WhatsApp",
  description: "Crie sua loja de camisas de time em minutos. Ligas, escudos e artes prontas, pedido direto no WhatsApp.",
};

const GRAD = "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]";
const TXT = "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-transparent";
const ESCUDOS = ["flamengo", "corinthians", "palmeiras", "sao-paulo", "santos", "vasco-da-gama", "gremio", "internacional", "cruzeiro", "atletico-mineiro", "botafogo", "fluminense", "bahia", "fortaleza"];
const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const mensalNoAnual = PRECO_ANUAL / 12;
const economia = PRECO_MENSAL * 12 - PRECO_ANUAL;
const pct = Math.round((economia / (PRECO_MENSAL * 12)) * 100);

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00D4FF]">{children}</p>;
}
function Cta({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <Link href={ASSINAR_HREF} className={`inline-block rounded-full ${GRAD} px-7 py-4 text-sm font-semibold uppercase tracking-wide text-white shadow-[0_0_40px_-8px_#0A5CFF] transition hover:scale-[1.03] ${className}`}>{children}</Link>;
}

export default function Home() {
  return (
    <main className="relative overflow-x-clip bg-[#05070D] text-white" style={{ fontFamily: "Poppins, sans-serif", backgroundImage: "radial-gradient(rgba(255,255,255,.07) 1px, transparent 1px)", backgroundSize: "26px 26px" }}>
      <Nav />

      {/* HERO */}
      <section className="relative px-5 pb-16 pt-36 text-center md:pt-44">
        <div className="pointer-events-none absolute left-1/2 top-0 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[#0A5CFF]/25 blur-[120px]" />
        <Reveal className="relative mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70"><span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF]" /> O catálogo de camisas de time</span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] md:text-7xl">A loja que já nasce <span className={TXT}>cheia.</span></h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/65 md:text-lg">Ligas, escudos e artes prontas. Você coloca a sua marca e os preços, o cliente pede direto no seu WhatsApp.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Cta>Quero minha loja</Cta>
            <Link href={DEMO_HREF} className="rounded-full border border-white/15 px-7 py-4 text-sm font-semibold text-white/85 transition hover:bg-white/5">Ver loja demonstração</Link>
          </div>
        </Reveal>
        {/* faixa de escudos */}
        <div className="relative mt-16 overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_15%,#000_85%,transparent)]">
          <div className="flex w-max animate-[marq_40s_linear_infinite] gap-6">
            {[...ESCUDOS, ...ESCUDOS].map((e, k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={k} src={`/escudos/${e}.webp`} alt="" className="h-14 w-14 shrink-0 object-contain opacity-80" />
            ))}
          </div>
        </div>
      </section>

      {/* VÍDEO (espaço reservado) */}
      <section className="px-5 pb-24">
        <Reveal className="mx-auto max-w-4xl">
          <div id="video" className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0B1020] to-[#05070D]">
            <div className="absolute inset-0 opacity-60" style={{ background: "radial-gradient(600px circle at 50% 40%, rgba(10,92,255,.25), transparent 60%)" }} />
            <div className="relative text-center">
              <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${GRAD} shadow-[0_0_60px_-5px_#0A5CFF]`}><svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z" /></svg></span>
              <p className="mt-4 text-sm text-white/60">Vídeo de apresentação em breve</p>
            </div>
          </div>
        </Reveal>
      </section>

      <Passos />

      {/* SIMULADOR */}
      <section className="px-5 py-24">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Simulador</Eyebrow>
          <h2 className="text-3xl font-bold md:text-5xl">Quanto a sua loja pode <span className={TXT}>render?</span></h2>
        </Reveal>
        <Reveal><Simulador /></Reveal>
      </section>

      {/* COMPARAÇÃO */}
      <section className="px-5 py-24">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Comparação</Eyebrow>
          <h2 className="text-3xl font-bold md:text-5xl">Por que não montar <span className={TXT}>do zero?</span></h2>
        </Reveal>
        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
          <Reveal><Spot className="h-full p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/40">Do zero</p>
            <ul className="mt-4 space-y-3 text-white/60">
              {["Contratar programador e designer", "Fotografar e cadastrar cada camisa", "Semanas até a loja ir ao ar", "Atualizar tudo na mão, sempre"].map((x) => <li key={x} className="flex gap-3"><span className="text-white/30">✕</span>{x}</li>)}
            </ul>
          </Spot></Reveal>
          <Reveal delay={120}><Spot className="h-full border-[#0A5CFF]/40 p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00D4FF]">Com a Catalogol</p>
            <ul className="mt-4 space-y-3">
              {["Painel simples, sem código", "Ligas, escudos e artes já prontos", "Loja no ar em minutos", "Pedido direto no seu WhatsApp"].map((x) => <li key={x} className="flex gap-3"><span className="text-[#00D4FF]">✓</span>{x}</li>)}
            </ul>
          </Spot></Reveal>
        </div>
      </section>

      {/* DEMO */}
      <section className="px-5 py-24">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Tela real</Eyebrow>
          <h2 className="text-3xl font-bold md:text-5xl">Veja como o seu cliente <span className={TXT}>vai ver.</span></h2>
        </Reveal>
        <Reveal className="mx-auto w-[280px] md:w-[320px]">
          <div className="rounded-[2.4rem] border border-white/15 bg-[#05070D] p-2 shadow-[0_0_100px_-15px_#0A5CFF]">
            <iframe src={DEMO_HREF} title="Loja demonstração" loading="lazy" className="aspect-[9/17] w-full rounded-[1.8rem] bg-white" />
          </div>
          <div className="mt-6 text-center"><Link href={DEMO_HREF} className="text-sm font-semibold text-[#00D4FF] hover:underline">Abrir em tela cheia →</Link></div>
        </Reveal>
      </section>

      {/* PLANOS */}
      <section id="planos" className="px-5 py-24">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Planos</Eyebrow>
          <h2 className="text-3xl font-bold md:text-5xl">Escolha o plano e a loja fica <span className={TXT}>pronta na hora.</span></h2>
        </Reveal>
        <div className="mx-auto grid max-w-3xl gap-4 md:grid-cols-2">
          <Reveal><Spot className="h-full p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/40">Plano mensal</p>
            <p className="mt-4 flex items-baseline gap-1"><span className="text-white/50">R$</span><span className="text-6xl font-extrabold">{brl(PRECO_MENSAL)}</span><span className="text-white/50">/mês</span></p>
            <p className="mt-2 text-sm text-white/50">Cancele quando quiser.</p>
            <Lista />
            <Link href={ASSINAR_HREF} className="mt-7 block rounded-full border border-white/20 py-3.5 text-center text-sm font-semibold uppercase tracking-wide transition hover:bg-white/5">Assinar mensal</Link>
          </Spot></Reveal>
          <Reveal delay={120}><Spot className="h-full border-[#0A5CFF]/60 p-7">
            <div className="flex items-center justify-between"><p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00D4FF]">Plano anual</p><span className={`rounded-full ${GRAD} px-3 py-1 text-[10px] font-bold uppercase tracking-wider`}>Mais escolhido</span></div>
            <p className="mt-4 flex items-baseline gap-1"><span className="text-white/50">R$</span><span className="text-6xl font-extrabold">{brl(PRECO_ANUAL)}</span><span className="text-white/50">/ano</span></p>
            <p className={`mt-2 text-sm font-semibold ${TXT}`}>≈ R$ {brl(mensalNoAnual)} por mês · poupe {pct}%</p>
            <div className="mt-3 rounded-xl border border-[#0A5CFF]/30 bg-[#0A5CFF]/10 px-3 py-2 text-sm">Você economiza <b>R$ {brl(economia)}</b> por ano comparado ao mensal.</div>
            <Lista />
            <Link href={ASSINAR_HREF} className={`mt-7 block rounded-full ${GRAD} py-3.5 text-center text-sm font-semibold uppercase tracking-wide shadow-[0_0_40px_-8px_#0A5CFF]`}>Assinar anual</Link>
          </Spot></Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section id="duvidas" className="px-5 py-24">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Dúvidas</Eyebrow>
          <h2 className="text-3xl font-bold md:text-5xl">O que todo lojista <span className={TXT}>pergunta antes.</span></h2>
        </Reveal>
        <Reveal><Faq /></Reveal>
      </section>

      {/* CTA FINAL */}
      <section className="px-5 py-28 text-center">
        <Reveal className="relative mx-auto max-w-3xl">
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0A5CFF]/25 blur-[110px]" />
          <h2 className="relative text-4xl font-extrabold leading-tight md:text-6xl">Seu time já está <span className={TXT}>em campo.</span></h2>
          <p className="relative mx-auto mt-4 max-w-md text-white/60">Crie a sua loja agora e comece a receber pedidos no WhatsApp.</p>
          <Cta className="relative mt-8">Quero minha loja</Cta>
        </Reveal>
      </section>

      <footer className="border-t border-white/10 px-5 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/wordmark-escuro.png" alt="Catalogol" className="mx-auto h-8 w-auto" />
        <p className="mt-3 text-xs text-white/40">catalogol.com · sua loja de camisas, pronta.</p>
      </footer>
    </main>
  );
}

function Lista() {
  return (
    <ul className="mt-5 space-y-2 text-sm text-white/75">
      {["Catálogo com ligas, escudos e artes prontas", "Sua marca, cores e banners", "Pedido direto no seu WhatsApp", "Painel simples, sem código"].map((x) => <li key={x} className="flex gap-2"><span className="text-[#00D4FF]">✓</span>{x}</li>)}
    </ul>
  );
}
