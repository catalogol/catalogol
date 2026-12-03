"use client";
import { useEffect, useRef, useState } from "react";

const PASSOS = [
  { n: "01", t: "Você cria a conta.", d: "Cadastro em 1 minuto. Sua loja já nasce no ar, com um link só seu.", chip: "Painel do lojista" },
  { n: "02", t: "Põe a sua cara.", d: "Logo, cor e banners no painel. Ligas, escudos e categorias já estão lá.", chip: "Sua marca" },
  { n: "03", t: "Monta o catálogo.", d: "Escolha as camisas e defina os preços. A loja se organiza sozinha.", chip: "Catálogo" },
  { n: "04", t: "E o pedido chega.", d: "Mande o link. O cliente escolhe e o pedido chega pronto no seu WhatsApp.", chip: "No celular do cliente" },
];
const CORES = ["#0A5CFF", "#16A34A", "#F59E0B", "#E11D48"];
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function Tela({ i, t }: { i: number; t: number }) {
  const base = "absolute inset-x-0 bottom-0 top-9 flex flex-col gap-2.5 px-3.5 pb-3 transition-all duration-500";
  const cls = (k: number) => `${base} ${i === k ? "translate-y-0 opacity-100" : i > k ? "-translate-y-8 opacity-0" : "translate-y-8 opacity-0"}`;
  const nome = "Rafa Mantos", email = "rafa@email.com";
  const n1 = nome.slice(0, Math.floor(clamp(t / 0.4) * nome.length));
  const e1 = email.slice(0, Math.floor(clamp((t - 0.42) / 0.3) * email.length));
  const pronto = t > 0.85;
  const sel = Math.min(3, Math.floor(t * 4));
  const cor = CORES[sel];
  const cards = ["flamengo", "corinthians", "palmeiras", "sao-paulo", "santos", "gremio"];
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[1.7rem] bg-[#0B1020] text-white">
      <div className="absolute inset-x-0 top-0 z-10 flex h-9 items-center justify-between px-5 text-[10px] font-semibold"><span>9:41</span><span className="h-4 w-14 rounded-full bg-black" /><span>●●●</span></div>

      <div className={cls(0)}>
        <p className="mt-1 text-[11px] text-white/50">Criar conta</p>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">Nome da loja</span><p className="mt-0.5 h-4 text-sm font-semibold">{n1}<span className="animate-pulse">{t < 0.42 ? "|" : ""}</span></p></div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">E-mail</span><p className="mt-0.5 h-4 text-sm font-semibold">{e1}<span className="animate-pulse">{t >= 0.42 && t < 0.78 ? "|" : ""}</span></p></div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">Senha</span><p className="mt-0.5 h-4 text-sm tracking-widest">{t > 0.75 ? "••••••••" : ""}</p></div>
        <div className={`mt-1 rounded-xl py-3 text-center text-xs font-bold transition-all duration-500 ${pronto ? "scale-105 bg-[#16A34A]" : "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]"}`}>{pronto ? "✓ Loja criada!" : "Criar minha loja"}</div>
        <p className={`mt-auto text-center text-[10px] transition-opacity ${pronto ? "text-[#00D4FF] opacity-100" : "text-white/40"}`}>catalogol.com/{pronto ? "rafamantos" : "sualoja"}</p>
      </div>

      <div className={cls(1)}>
        <div className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors duration-500" style={{ background: cor }}>
          <div className={`grid h-8 w-8 place-items-center rounded-lg bg-white text-sm transition-all duration-500 ${t > 0.08 ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>⚽</div>
          <p className="text-xs font-bold">Rafa Mantos</p>
        </div>
        <p className="text-[10px] text-white/50">Cor da loja</p>
        <div className="flex gap-2">{CORES.map((c, k) => (<span key={c} style={{ background: c }} className={`h-7 w-7 rounded-full transition-all duration-300 ${k === sel ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0B1020]" : ""}`} />))}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banners/principais/bem-vindo-mobile.webp" alt="" className={`mt-1 w-full rounded-xl transition-all duration-700 ${t > 0.3 ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"}`} />
        <div className="flex gap-2">{["Brasileirão", "Premier"].map((x, k) => (<span key={x} style={{ transitionDelay: `${k * 150}ms`, background: t > 0.55 ? cor : undefined }} className="rounded-full border border-white/15 px-3 py-1 text-[10px] transition-all duration-500">{x}</span>))}</div>
      </div>

      <div className={cls(2)}>
        <div className="mt-1 flex items-center justify-between"><p className="text-[11px] text-white/50">Produtos</p><span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px]">{Math.min(6, 1 + Math.floor(t * 6))} adicionados</span></div>
        <div className="grid grid-cols-2 gap-2" style={{ transform: `translateY(${-t * 26}px)` }}>
          {cards.map((e, k) => (
            <div key={e} style={{ transitionDelay: `${k * 60}ms` }} className={`rounded-xl border border-white/10 bg-white/5 p-2.5 text-center transition-all duration-500 ${t > k * 0.13 ? "translate-y-0 scale-100 opacity-100" : "translate-y-5 scale-90 opacity-0"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/escudos/${e}.webp`} alt="" className="mx-auto h-11 w-11 object-contain" />
              <p className="mt-1.5 text-[10px] font-semibold">R$ 149,90</p>
              <div className="mx-auto mt-1 h-1 w-8 rounded-full bg-[#00D4FF]/60" />
            </div>
          ))}
        </div>
      </div>

      <div className={cls(3)}>
        <div className="mt-1 flex items-center gap-2 border-b border-white/10 pb-2"><span className="grid h-7 w-7 place-items-center rounded-full bg-[#16A34A] text-xs">R</span><div><p className="text-[11px] font-semibold">Rafa Mantos</p><p className="text-[9px] text-[#16A34A]">online</p></div></div>
        <div className={`max-w-[88%] rounded-2xl rounded-tl-sm bg-white/10 p-2.5 text-[10.5px] leading-snug transition-all duration-500 ${t > 0.08 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>Olá! Quero fazer um pedido:<br />1x Camisa Flamengo I — M<br />1x Camisa Palmeiras — G<br /><b>Total: R$ 299,80</b></div>
        <div className={`flex gap-1 pl-2 ${t > 0.4 && t < 0.55 ? "opacity-100" : "hidden"}`}>{[0, 1, 2].map((d) => (<span key={d} style={{ animation: `dots 1s ${d * 0.2}s infinite` }} className="h-1.5 w-1.5 rounded-full bg-white" />))}</div>
        <div className={`ml-auto max-w-[78%] rounded-2xl rounded-tr-sm bg-[#16A34A] p-2.5 text-[10.5px] transition-all duration-500 ${t > 0.55 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>Pedido recebido! Já te passo o Pix 🙌</div>
        <div className={`mt-auto rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-3 py-2 text-center text-[11px] font-semibold text-[#00D4FF] transition-all duration-500 ${t > 0.8 ? "scale-100 opacity-100" : "scale-90 opacity-0"}`}>✓ Pedido #1 confirmado</div>
      </div>
    </div>
  );
}

export function Passos() {
  const box = useRef<HTMLDivElement>(null);
  const [P, setP] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = box.current; if (!el) return;
      const r = el.getBoundingClientRect();
      setP(Math.min(0.999, Math.max(0, -r.top / (r.height - innerHeight))));
    };
    on();
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);
  const i = Math.floor(P * PASSOS.length);
  const t = P * PASSOS.length - i;
  const rx = 4 - t * 4, ry = -8 + t * 10;
  return (
    <section ref={box} id="como-funciona" className="sec-dark sec-round relative h-[520vh]">
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0A5CFF]/20 blur-[110px]" />
        <div className="relative mx-auto grid w-full max-w-5xl items-center gap-3 px-5 pt-16 text-center md:grid-cols-2 md:gap-10 md:pt-0 md:text-left">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00D4FF]">Como funciona · passo {PASSOS[i].n}</p>
            <div className="relative h-[84px] md:h-[150px]">
              {PASSOS.map((p, k) => (
                <h2 key={p.n} className={`absolute inset-0 text-3xl font-extrabold leading-[1.05] transition-all duration-500 md:text-6xl ${i === k ? "translate-y-0 opacity-100 blur-0" : i > k ? "-translate-y-6 opacity-0 blur-sm" : "translate-y-6 opacity-0 blur-sm"}`}>{p.t}</h2>
              ))}
            </div>
            <div className="relative h-[44px] md:h-[56px]">
              {PASSOS.map((p, k) => (
                <p key={p.n} className={`absolute inset-0 text-sm text-white/65 transition-all duration-500 md:max-w-md md:text-base ${i === k ? "opacity-100" : "opacity-0"}`}>{p.d}</p>
              ))}
            </div>
            <div className="mt-3 flex justify-center gap-2 md:mt-6 md:justify-start">
              {PASSOS.map((p, k) => (
                <span key={p.n} className={`relative overflow-hidden rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors md:px-5 md:py-2 ${i === k ? "border-white/30 text-white" : "border-white/10 text-white/40"}`}>
                  {i === k && <span className="absolute inset-y-0 left-0 bg-white/15" style={{ width: `${t * 100}%` }} />}
                  <span className="relative">{i === k ? `Passo ${p.n}` : p.n}</span>
                </span>
              ))}
            </div>
          </div>
          <div className="relative mx-auto" style={{ perspective: 1000 }}>
            <span key={i} style={{ animation: "pop .5s both" }} className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-[#0B1020] px-3 py-1 text-[10px] font-bold">{PASSOS[i].chip}</span>
            <div className="pw mx-auto rounded-[2.2rem] border border-white/20 bg-[#05070D] p-1.5 shadow-[0_0_90px_-10px_#0A5CFF] transition-transform duration-300" style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg)` }}>
              <div className="aspect-[9/17]"><Tela i={i} t={t} /></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
