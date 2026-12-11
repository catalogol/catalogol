"use client";
import { useEffect, useRef, useState } from "react";
import { PhoneFrame } from "./PhoneFrame";

const PASSOS = [
  { n: "01", t: "Você cria a conta.", d: "Cadastro em 1 minuto. Sua loja já nasce no ar, com um link só seu.", chip: "Painel do lojista" },
  { n: "02", t: "Põe a sua cara.", d: "Logo, cor e banners no painel. Ligas, escudos e categorias já estão lá.", chip: "Sua marca" },
  { n: "03", t: "Monta o catálogo.", d: "Escolha as camisas e defina os preços. A loja se organiza sozinha.", chip: "Catálogo" },
  { n: "04", t: "Manda o link.", d: "No status, na bio, nos grupos. catalogol.com/sualoja", chip: "No Instagram" },
  { n: "05", t: "O cliente compra.", d: "Ele escolhe, paga por Pix ou cartão e o pedido já cai pago no seu painel.", chip: "No celular do cliente" },
  { n: "06", t: "E a venda avisa.", d: "Cada venda vira uma notificação no seu celular, na hora.", chip: "No seu celular" },
];
const FOTOS = [
  ["liverpool", "Liverpool I 24/25", "R$ 149,90"],
  ["real-madrid", "Real Madrid Retrô", "R$ 159,90"],
  ["palmeiras", "Palmeiras Retrô", "R$ 149,90"],
  ["argentina", "Argentina Feminina", "R$ 139,90"],
  ["liverpool-visitante", "Liverpool II 24/25", "R$ 149,90"],
  ["liverpool-terceira", "Liverpool III 24/25", "R$ 149,90"],
];
const CORES = ["#0A5CFF", "#16A34A", "#F59E0B", "#E11D48"];
const clamp = (x: number) => Math.min(1, Math.max(0, x));

function Tela({ i, t }: { i: number; t: number }) {
  const base = "absolute inset-x-0 bottom-0 top-11 flex flex-col gap-2.5 px-3.5 pb-3 transition-all duration-500";
  const cls = (k: number) => `${base} ${i === k ? "translate-y-0 opacity-100" : i > k ? "-translate-y-8 opacity-0" : "translate-y-8 opacity-0"}`;
  const nome = "Catalogol", email = "contato@catalogol.com";
  const n1 = nome.slice(0, Math.floor(clamp(t / 0.4) * nome.length));
  const e1 = email.slice(0, Math.floor(clamp((t - 0.42) / 0.3) * email.length));
  const pronto = t > 0.85;
  const sel = Math.min(3, Math.floor(t * 4));
  const cor = CORES[sel];
  const link = "catalogol.com/sualoja";
  const linkTxt = link.slice(0, Math.floor(clamp((t - 0.12) / 0.5) * link.length));
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1020] text-white">
      <div className="absolute inset-x-0 top-0 z-10 flex h-11 items-end pb-1 items-center justify-between px-5 text-[10px] font-semibold"><span>9:41</span><span className="h-4 w-14" /><span>●●●</span></div>

      <div className={cls(0)}>
        <p className="mt-1 text-[11px] text-white/50">Criar conta</p>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">Nome da loja</span><p className="mt-0.5 h-4 text-sm font-semibold">{n1}<span className="animate-pulse">{t < 0.42 ? "|" : ""}</span></p></div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">E-mail</span><p className="mt-0.5 h-4 text-sm font-semibold">{e1}<span className="animate-pulse">{t >= 0.42 && t < 0.78 ? "|" : ""}</span></p></div>
        <div className="rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[11px]"><span className="text-white/40">Senha</span><p className="mt-0.5 h-4 text-sm tracking-widest">{t > 0.75 ? "••••••••" : ""}</p></div>
        <div className={`mt-1 rounded-xl py-3 text-center text-xs font-bold transition-all duration-500 ${pronto ? "scale-105 bg-[#16A34A]" : "bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF]"}`}>{pronto ? "✓ Loja criada!" : "Criar minha loja"}</div>
        <p className={`mt-auto text-center text-[10px] transition-opacity ${pronto ? "text-[#00D4FF] opacity-100" : "text-white/40"}`}>catalogol.com/{pronto ? "catalogol" : "sualoja"}</p>
      </div>

      <div className={cls(1)}>
        <div className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors duration-500" style={{ background: cor }}>
          <div className={`grid h-8 w-8 place-items-center rounded-lg bg-white text-sm transition-all duration-500 ${t > 0.08 ? "scale-100 opacity-100" : "scale-50 opacity-0"}`}>⚽</div>
          <p className="text-xs font-bold">Catalogol</p>
        </div>
        <p className="text-[10px] text-white/50">Cor da loja</p>
        <div className="flex gap-2">{CORES.map((c, k) => (<span key={c} style={{ background: c }} className={`h-7 w-7 rounded-full transition-all duration-300 ${k === sel ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0B1020]" : ""}`} />))}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banners/principais/bem-vindo-mobile.webp" alt="" className={`mt-1 w-full rounded-xl transition-all duration-700 ${t > 0.3 ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"}`} />
        <div className="flex gap-2">{["Brasileirão", "Premier"].map((x, k) => (<span key={x} style={{ transitionDelay: `${k * 150}ms`, background: t > 0.55 ? cor : undefined }} className="rounded-full border border-white/15 px-3 py-1 text-[10px] transition-all duration-500">{x}</span>))}</div>
      </div>

      <div className={cls(2)}>
        <div className="mt-1 flex items-center justify-between"><p className="text-[11px] text-white/50">Produtos</p><span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px]">{Math.min(6, 1 + Math.floor(t * 6))} adicionados</span></div>
        <div className="grid grid-cols-2 gap-2" style={{ transform: `translateY(${-t * 40}px)` }}>
          {FOTOS.map(([f, nm, pr], k) => (
            <div key={f} style={{ transitionDelay: `${k * 60}ms` }} className={`overflow-hidden rounded-xl border border-white/10 bg-white/5 transition-all duration-500 ${t > k * 0.13 ? "translate-y-0 scale-100 opacity-100" : "translate-y-5 scale-90 opacity-0"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/camisas/${f}.webp`} alt="" className="aspect-square w-full object-cover" />
              <div className="px-2 py-1.5"><p className="truncate text-[9px] text-white/70">{nm}</p><p className="text-[10px] font-bold">{pr}</p></div>
            </div>
          ))}
        </div>
      </div>

      <div className={`${base} !px-0 !pt-11 bg-white text-[#111] ${i === 3 ? "translate-y-0 opacity-100" : i > 3 ? "-translate-y-8 opacity-0" : "translate-y-8 opacity-0"}`}>
        <div className="flex items-center justify-between px-3 pt-1"><p className="text-[12px] font-bold">catalogol</p><span className="text-[11px]">⊕ ☰</span></div>
        <div className="flex items-center gap-3 px-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-[#F59E0B] via-[#E11D48] to-[#A21CAF] p-[2px]"><span className="grid h-full w-full place-items-center rounded-full bg-white p-[2px]">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo/catalogol-icone.png" alt="" className="h-full w-full rounded-full object-contain" /></span></span>
          <div className="flex flex-1 justify-around text-center text-[9px]">{[["86", "posts"], ["2.418", "seguidores"], ["312", "seguindo"]].map(([a, b]) => (<div key={b}><p className="text-[12px] font-bold leading-tight">{a}</p>{b}</div>))}</div>
        </div>
        <div className="px-3 text-[9.5px] leading-snug">
          <p className="font-bold">Catalogol</p>
          <p>Camisas de time 26/27 e retrô</p>
          <p>Envio pro Brasil todo · PIX e cartão</p>
          <p className="mt-0.5 h-4 text-[#0A5CFF]"><span className={`inline-block rounded px-1 transition-colors duration-500 ${t > 0.2 ? "bg-[#0A5CFF]/10" : ""}`}>{linkTxt}</span><span className="animate-pulse">{t > 0.12 && t < 0.62 ? "|" : ""}</span></p>
        </div>
        <div className="flex gap-1.5 px-3 text-[9px] font-semibold"><span className="flex-1 rounded-md bg-[#EFEFEF] py-1.5 text-center">Editar perfil</span><span className="flex-1 rounded-md bg-[#EFEFEF] py-1.5 text-center">Compartilhar perfil</span></div>
        <div className="mt-1 grid grid-cols-3 gap-[2px]">
          {FOTOS.map(([f], k) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={f} src={`/camisas/${f}.webp`} alt="" style={{ transitionDelay: `${k * 70}ms` }} className={`aspect-square w-full object-cover transition-all duration-500 ${i === 3 ? "scale-100 opacity-100" : "scale-90 opacity-0"}`} />
          ))}
        </div>
        <span className={`absolute right-3 top-[7.4rem] rounded-full bg-[#111] px-2 py-1 text-[8.5px] font-semibold text-white transition-all duration-500 ${t > 0.72 ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}>✓ Link na bio</span>
      </div>

      <div className={cls(4)}>
        <div className="mt-1 flex items-center justify-between border-b border-white/10 pb-2"><p className="text-[11px] font-semibold">Finalizar compra</p><span className="rounded-full bg-white/10 px-2 py-0.5 text-[9px] text-white/70">🔒 Seguro</span></div>
        <div className={`rounded-xl bg-white/10 p-2.5 text-[10.5px] leading-snug transition-all duration-500 ${t > 0.08 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>1x Camisa Flamengo I — M<br />1x Camisa Palmeiras — G<br /><b>Total: R$ 299,80</b></div>
        <div className={`flex gap-2 transition-all duration-500 ${t > 0.3 ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}>
          <span className={`flex-1 rounded-lg border px-2 py-1.5 text-center text-[10px] font-semibold ${t > 0.45 ? "border-[#00D4FF] bg-[#00D4FF]/15 text-[#00D4FF]" : "border-white/15 text-white/70"}`}>Pix</span>
          <span className="flex-1 rounded-lg border border-white/15 px-2 py-1.5 text-center text-[10px] font-semibold text-white/70">Cartão</span>
        </div>
        <div className={`mx-auto grid h-24 w-24 place-items-center rounded-xl bg-white p-1.5 transition-all duration-500 ${t > 0.5 && t < 0.8 ? "scale-100 opacity-100" : "hidden"}`}>
          <div className="h-full w-full" style={{ backgroundImage: "linear-gradient(90deg,#111 50%,transparent 50%),linear-gradient(#111 50%,transparent 50%)", backgroundSize: "10px 10px", opacity: 0.85 }} />
        </div>
        <div className={`mt-auto rounded-xl border border-[#00D4FF]/30 bg-[#00D4FF]/10 px-3 py-2 text-center text-[11px] font-semibold text-[#00D4FF] transition-all duration-500 ${t > 0.8 ? "scale-100 opacity-100" : "scale-90 opacity-0"}`}>✓ Pagamento confirmado · Pedido #1</div>
      </div>
      <div className={`${base} !px-0 ${i === 5 ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"}`} style={{ background: "linear-gradient(180deg,#0E3B22 0%,#071A12 55%,#04070D 100%)" }}>
        <div className="mt-6 text-center"><p className="text-[34px] font-semibold leading-none tracking-tight">9:41</p><p className="mt-1 text-[9px] text-white/70">quinta-feira, 3 de dezembro</p></div>
        <div className="mt-4 space-y-2 px-3">
          {[["R$ 149,90", "Liverpool I 24/25 · M", "#8QX2M", 0.12], ["R$ 299,80", "2 itens · Palmeiras Retrô e mais", "#7KP4D", 0.5]].map(([v, d, id, at]) => (
            <div key={id as string} style={{ animation: t > (at as number) ? "pop .5s both" : undefined }} className={`rounded-2xl bg-white/90 p-2.5 text-[#111] shadow-lg ${t > (at as number) ? "" : "hidden"}`}>
              <div className="flex items-center gap-1.5 text-[8.5px] font-semibold text-black/50">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo/catalogol-icone.png" alt="" className="h-4 w-4 rounded" />CATALOGOL<span className="ml-auto font-normal">agora</span></div>
              <p className="mt-1 text-[10.5px] font-bold">Nova venda paga · {v as string} · PIX</p>
              <p className="text-[9px] text-black/60">Pedido {id as string} · {d as string}</p>
            </div>
          ))}
        </div>
        <div className={`mt-auto rounded-xl border border-[#16A34A]/40 bg-[#16A34A]/15 mx-3 px-3 py-2 text-center text-[11px] font-semibold text-[#4ADE80] transition-all duration-500 ${t > 0.8 ? "scale-100 opacity-100" : "scale-90 opacity-0"}`}>+2 vendas hoje 🎉</div>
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
    <section ref={box} id="como-funciona" className="sec-dark sec-round relative h-[760vh]">
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0A5CFF]/20 blur-[110px]" />
        <div className="relative mx-auto grid w-full max-w-5xl items-center gap-2 px-5 pt-16 text-center md:grid-cols-2 md:gap-10 md:pt-0 md:text-left">
          <div>
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00D4FF]">Como funciona · passo {PASSOS[i].n}</p>
            <div className="relative h-[34px] md:h-[150px]">
              {PASSOS.map((p, k) => (
                <h2 key={p.n} className={`absolute inset-0 text-[26px] font-extrabold leading-[1.05] transition-all duration-500 md:text-6xl ${i === k ? "translate-y-0 opacity-100 blur-0" : i > k ? "-translate-y-6 opacity-0 blur-sm" : "translate-y-6 opacity-0 blur-sm"}`}>{p.t}</h2>
              ))}
            </div>
            <div className="relative h-[40px] md:h-[56px]">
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
            <PhoneFrame className="pw mx-auto transition-transform duration-300" style={{ transform: `rotateX(${rx}deg) rotateY(${ry}deg)` }}>
              <Tela i={i} t={t} />
            </PhoneFrame>
          </div>
        </div>
      </div>
    </section>
  );
}
