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
import { Reveal, Palavras } from "./_landing/Reveal";
import { DemoFrame } from "./_landing/DemoFrame";
import { Flutuantes } from "./_landing/Flutuantes";
import { Spot } from "./_landing/Spot";
import PixelCatalogol from "./_landing/PixelCatalogol";
import { ZapDuvida } from "./_landing/ZapDuvida";
import { WHATSAPP_HREF, ASSINAR_ANUAL_HREF, ASSINAR_HREF, ASSINAR_MENSAL_HREF, DEMO_HREF, PRECO_ANUAL, PRECO_MENSAL } from "./_landing/config";

export const metadata = {
  title: "Catalogol — crie sua loja de camisas de time e venda online",
  description: "Crie sua loja de camisas de time em minutos. Os produtos do fornecedor já vêm na sua loja, com ligas e escudos prontos, e o cliente paga direto no site por Pix ou cartão.",
};

const GRAD = "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]";
const TXT = "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-transparent";
const ESCUDOS = ["flamengo", "corinthians", "palmeiras", "sao-paulo", "santos", "vasco-da-gama", "gremio", "internacional", "cruzeiro", "atletico-mineiro", "botafogo", "fluminense", "bahia", "fortaleza"];
const brl = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const mensalNoAnual = PRECO_ANUAL / 12;
const porDiaAnual = PRECO_ANUAL / 365;
const porDiaMensal = PRECO_MENSAL / 30;
const economia = PRECO_MENSAL * 12 - PRECO_ANUAL;
const pct = Math.round((economia / (PRECO_MENSAL * 12)) * 100);

function Eyebrow({ children, claro = false }: { children: React.ReactNode; claro?: boolean }) {
  return <p className={`mb-3 font-mono text-[11px] uppercase tracking-[0.25em] ${claro ? "text-[#0A5CFF]" : "text-[#00D4FF]"}`}>{children}</p>;
}
function Cta({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <Link href={ASSINAR_HREF} className={`inline-block rounded-full ${GRAD} px-7 py-4 text-sm font-semibold uppercase tracking-wide text-white shadow-[0_0_40px_-8px_#0A5CFF] transition hover:scale-[1.03] ${className}`}>{children}</Link>;
}

export default function Home() {
  return (
    <main className="relative overflow-x-clip bg-[#05070D] text-white" style={{ fontFamily: "Poppins, sans-serif" }}>
      <PixelCatalogol />
      <Nav />

      {/* HERO */}
      <section className="sec-dark relative px-5 pb-16 pt-36 text-center md:pt-44">
        <Flutuantes />
        <div className="pointer-events-none absolute left-1/2 top-0 h-[480px] w-[900px] -translate-x-1/2 rounded-full bg-[#0A5CFF]/25 blur-[120px]" />
        <Reveal className="relative mx-auto max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-white/70"><span className="h-1.5 w-1.5 rounded-full bg-[#00D4FF]" /> O catálogo de camisas de time</span>
          <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] md:text-7xl">A loja que já nasce <span className={TXT}>cheia.</span></h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-white/65 md:text-lg">Os produtos do fornecedor já entram na sua loja sozinhos, com ligas e escudos prontos. Você coloca a sua marca e os preços, e o cliente compra direto no site, pagando por Pix ou cartão.</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Cta>Quero minha loja</Cta>
            <Link href={DEMO_HREF} className="rounded-full border border-white/15 px-7 py-4 text-sm font-semibold text-white/85 transition hover:bg-white/5">Ver loja demonstração</Link>
          </div>
        </Reveal>
        {/* faixa de escudos */}
        <div className="relative mt-16 overflow-hidden rounded-2xl bg-white py-4 shadow-[0_10px_40px_-12px_rgba(0,0,0,0.5)]">
          <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
          <div className="flex w-max animate-[marq_40s_linear_infinite] gap-8">
            {[...ESCUDOS, ...ESCUDOS].map((e, k) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={k} src={`/escudos/${e}.webp`} alt="" className="h-14 w-14 shrink-0 object-contain" />
            ))}
          </div>
          </div>
        </div>
      </section>

      {/* VÍDEO DE APRESENTAÇÃO */}
      <section className="sec-dark px-5 pb-24">
        <Reveal className="mx-auto max-w-4xl">
          <div id="video" className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-[#05070D] shadow-[0_30px_100px_-30px_rgba(10,92,255,.55)]">
            <video className="h-full w-full" controls playsInline preload="none" poster="/video/catalogol-apresentacao.jpg" aria-label="Vídeo de apresentação do Catalogol">
              <source src="/video/catalogol-apresentacao.mp4" type="video/mp4" />
            </video>
          </div>
        </Reveal>
      </section>

      {/* LOJA PRONTA EM 5 MINUTOS */}
      <section className="sec-dark px-5 pb-24">
        <div className="mx-auto max-w-6xl">
          <Reveal className="text-center">
            <p className="text-sm font-semibold uppercase tracking-widest text-[#38BDF8]">Sem complicação</p>
            <h2 className="mt-3 text-3xl font-extrabold md:text-5xl">Sua loja pronta em <span className="text-[#38BDF8]">5 minutos</span></h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-white/65 md:text-lg">Sem programar, sem designer e sem esperar. Ligas, escudos e catálogo já vêm prontos: você só coloca a sua marca e os preços.</p>
          </Reveal>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {[
              ["1", "Crie sua conta", "Só e-mail e senha."],
              ["2", "Escolha nome e cores", "A loja já ganha a sua cara."],
              ["3", "Defina seus preços", "Ligas, escudos e catálogo já prontos."],
              ["4", "Compartilhe o link", "Seus clientes compram direto, com Pix ou cartão."],
            ].map(([n, t, d], i) => (
              <Reveal key={n} delay={i * 100} from="zoom">
                <div className="h-full rounded-3xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_30px_80px_-40px_rgba(10,92,255,.7)]">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-[#0A5CFF] text-lg font-extrabold text-white">{n}</span>
                  <h3 className="mt-4 text-lg font-bold">{t}</h3>
                  <p className="mt-1 text-sm text-white/60">{d}</p>
                </div>
              </Reveal>
            ))}
          </div>
          <Reveal className="mt-10 text-center">
            <Link href={ASSINAR_HREF} className="inline-block rounded-full bg-[#0A5CFF] px-8 py-4 text-base font-bold text-white shadow-[0_10px_40px_-10px_rgba(10,92,255,.8)] transition hover:bg-[#0848cc]">Criar minha loja agora</Link>
          </Reveal>
        </div>
      </section>

      <Passos />

      <Simulador />

      {/* COMPARAÇÃO */}
      <section className="sec-light sec-round px-5 py-28">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow claro>Comparação</Eyebrow>
          <Palavras className="text-3xl font-bold md:text-5xl" texto="Por que não montar" destaque="do zero?" />
        </Reveal>
        <div className="mx-auto grid max-w-4xl gap-4 md:grid-cols-2">
          <Reveal from="left"><Spot claro className="h-full p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0B1020]/40">Do zero</p>
            <ul className="mt-4 space-y-3 text-[#0B1020]/60">
              {["Contratar programador e designer", "Fotografar e cadastrar cada camisa", "Semanas até a loja ir ao ar", "Atualizar tudo na mão, sempre"].map((x) => <li key={x} className="flex gap-3"><span className="text-[#E11D48]">✕</span>{x}</li>)}
            </ul>
          </Spot></Reveal>
          <Reveal from="right" delay={120}><Spot claro className="h-full !border-[#0A5CFF]/50 p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0A5CFF]">Com a Catalogol</p>
            <ul className="mt-4 space-y-3 font-medium">
              {["Painel simples, sem código", "Ligas, escudos e catálogo já prontos", "Loja no ar em minutos", "Fornecedor internacional já conectado", "Pagamento por Pix e cartão no site"].map((x) => <li key={x} className="flex gap-3"><span className="text-[#0A5CFF]">✓</span>{x}</li>)}
            </ul>
          </Spot></Reveal>
        </div>
      </section>

      {/* FORNECEDOR */}
      <section className="sec-dark sec-round overflow-hidden px-5 py-28">
        <div className="pointer-events-none absolute left-1/2 top-0 h-72 w-[700px] -translate-x-1/2 rounded-full bg-[#0A5CFF]/20 blur-[110px]" />
        <Reveal className="relative mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Fornecedor</Eyebrow>
          <Palavras className="text-3xl font-bold md:text-5xl" texto="Ainda não tem fornecedor?" destaque="A gente tem." />
          <p className="mx-auto mt-4 max-w-xl text-white/65">Dentro da Catalogol você encontra um fornecedor internacional de confiança. Escolha ele e o catálogo inteiro já fica conectado à sua loja.</p>
        </Reveal>
        <div className="relative mx-auto grid max-w-4xl gap-4 md:grid-cols-3">
          {[["01", "Sem fornecedor? Sem problema", "Você não precisa sair procurando. O fornecedor já está dentro da plataforma."], ["02", "Catálogo todo conectado", "Todo o catálogo do fornecedor já aparece na sua loja, pronto pra vender."], ["03", "Você define o seu preço", "Coloque a sua margem e o seu preço. A venda e o cliente continuam sendo seus."]].map(([n, t, d], k) => (
            <Reveal key={n} delay={k * 120}><Spot className="h-full p-6"><p className="font-mono text-xs text-[#00D4FF]">{n}</p><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-white/60">{d}</p></Spot></Reveal>
          ))}
        </div>
        <Reveal from="zoom" className="relative mx-auto mt-10 grid max-w-3xl grid-cols-3 gap-2 md:grid-cols-6">
          {["liverpool", "real-madrid", "palmeiras", "argentina", "liverpool-visitante", "liverpool-terceira"].map((f) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={`/camisas/${f}.webp`} alt="" className="aspect-square w-full rounded-2xl border border-white/10 object-cover" />
          ))}
        </Reveal>
      </section>

      {/* DEMO */}
      <section className="sec-light sec-round px-5 py-28">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow claro>Tela real</Eyebrow>
          <Palavras className="text-3xl font-bold md:text-5xl" texto="Veja como o seu cliente" destaque="vai ver." />
        </Reveal>
        <Reveal from="zoom" className="mx-auto w-[300px] md:w-[340px]">
          <DemoFrame />
          <div className="mt-6 text-center"><Link href={DEMO_HREF} className="text-sm font-semibold text-[#0A5CFF] hover:underline">Abrir em tela cheia →</Link></div>
        </Reveal>
      </section>

      {/* PLANOS */}
      <section id="planos" className="sec-dark sec-round px-5 py-28">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow>Planos</Eyebrow>
          <Palavras className="text-3xl font-bold md:text-5xl" texto="Escolha o plano e a loja fica" destaque="pronta na hora." />
        </Reveal>
        <div className="mx-auto grid max-w-3xl gap-4 md:grid-cols-2">
          <Reveal from="left"><Spot className="h-full p-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/40">Plano mensal</p>
            <p className="mt-4 flex items-baseline gap-1"><span className="text-white/50">R$</span><span className="text-6xl font-extrabold">{brl(PRECO_MENSAL)}</span><span className="text-white/50">/mês</span></p>
            <p className="mt-2 text-sm font-semibold text-white/70">≈ R$ {brl(porDiaMensal)} por dia</p>
            <p className="mt-1 text-sm text-white/50">Cancele quando quiser.</p>
            <Lista />
            <Link href={ASSINAR_MENSAL_HREF} className="mt-7 block rounded-full border border-white/20 py-3.5 text-center text-sm font-semibold uppercase tracking-wide transition hover:bg-white/5">Assinar mensal</Link>
          </Spot></Reveal>
          <Reveal from="right" delay={120}><Spot className="h-full !border-[#0A5CFF]/60 p-7">
            <div className="flex items-center justify-between"><p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00D4FF]">Plano anual</p><span className={`rounded-full ${GRAD} px-3 py-1 text-[10px] font-bold uppercase tracking-wider`}>Mais escolhido</span></div>
            <p className="mt-4 flex items-baseline gap-1"><span className="text-white/50">R$</span><span className="text-6xl font-extrabold">{brl(PRECO_ANUAL)}</span><span className="text-white/50">/ano</span></p>
            <p className={`mt-2 text-2xl font-extrabold ${TXT}`}>≈ R$ {brl(porDiaAnual)} por dia</p>
            <p className="mt-1 text-sm text-white/60">≈ R$ {brl(mensalNoAnual)} por mês · poupe {pct}%</p>
            <div className="mt-3 rounded-xl border border-[#0A5CFF]/30 bg-[#0A5CFF]/10 px-3 py-2 text-sm">Você economiza <b>R$ {brl(economia)}</b> por ano comparado ao mensal.</div>
            <Lista />
            <Link href={ASSINAR_ANUAL_HREF} className={`mt-7 block rounded-full ${GRAD} py-3.5 text-center text-sm font-semibold uppercase tracking-wide shadow-[0_0_40px_-8px_#0A5CFF]`}>Assinar anual</Link>
          </Spot></Reveal>
        </div>
        <Reveal className="mx-auto mt-8 max-w-3xl">
          <div className="rounded-2xl border border-[#0A5CFF]/30 bg-[#0A5CFF]/10 p-5 text-center md:p-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#00D4FF]">Já tem loja ou catálogo?</p>
            <p className="mt-2 text-base font-semibold md:text-lg">Quer migrar de outra plataforma ou integrar o catálogo que você já tem?</p>
            <p className="mt-1.5 text-sm text-white/65">Abra um chamado no suporte, dentro do painel. A nossa equipe analisa o seu caso e vê a melhor forma de ajudar a puxar os seus produtos.</p>
          </div>
        </Reveal>
        <p className="mx-auto mt-6 max-w-xl text-center text-xs text-white/40">R$ {brl(porDiaAnual)} por dia é o plano anual (R$ {brl(PRECO_ANUAL)} por ano). No mensal, R$ {brl(PRECO_MENSAL)} (cerca de R$ {brl(porDiaMensal)} por dia).</p>
      </section>

      {/* FAQ */}
      <section id="duvidas" className="sec-light sec-round px-5 py-28">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <Eyebrow claro>Dúvidas</Eyebrow>
          <Palavras className="text-3xl font-bold md:text-5xl" texto="O que todo lojista" destaque="pergunta antes." />
        </Reveal>
        <Reveal><Faq /></Reveal>
        <p className="mx-auto mt-10 max-w-md text-center text-sm text-zinc-600">Ficou com alguma dúvida? <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0A5CFF] underline">Chama a gente no WhatsApp</a> e eu te ajudo.</p>
      </section>

      {/* CTA FINAL */}
      <section className="sec-dark sec-round px-5 py-32 text-center">
        <Reveal className="relative mx-auto max-w-3xl">
          <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0A5CFF]/25 blur-[110px]" />
          <Palavras className="relative text-4xl font-extrabold leading-tight md:text-6xl" texto="Seu time já está" destaque="em campo." />
          <p className="relative mx-auto mt-4 max-w-md text-white/60">Crie a sua loja agora e comece a vender online.</p>
          <Cta className="relative mt-8">Quero minha loja</Cta>
        </Reveal>
      </section>

      <footer className="sec-dark border-t border-white/10 px-5 py-10 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/wordmark-escuro.png" alt="Catalogol" className="mx-auto h-8 w-auto" />
        <p className="mt-3 text-xs text-white/40">catalogol.com · sua loja de camisas, pronta.</p>
        <p className="mt-2 text-xs text-white/50"><a href="/termos" className="hover:text-white/80 hover:underline">Termos de Serviço</a> · <a href="/privacidade" className="hover:text-white/80 hover:underline">Política de Privacidade</a> · <a href="/cookies" className="hover:text-white/80 hover:underline">Cookies</a></p>
      </footer>
      <ZapDuvida />
    </main>
  );
}

function Lista() {
  return (
    <ul className="mt-5 space-y-2 text-sm text-white/75">
      {["Catálogo com ligas e escudos prontos", "Sua marca, cores e banners", "Pagamento por Pix e cartão no site", "Fornecedor internacional com catálogo já conectado", "Painel simples, sem código"].map((x) => <li key={x} className="flex gap-2"><span className="text-[#00D4FF]">✓</span>{x}</li>)}
    </ul>
  );
}
