"use client";
import { useEffect, useRef, useState } from "react";

const PASSOS = [
  { n: "01", t: "Crie sua conta", d: "Cadastro em 1 minuto. Sua loja já nasce no ar, com um link só seu." },
  { n: "02", t: "Deixe com a sua cara", d: "Nome, logo, cor e banners. Ligas, escudos e categorias já vêm prontos." },
  { n: "03", t: "Monte o catálogo", d: "Escolha as camisas, defina os preços e a loja se organiza sozinha." },
  { n: "04", t: "Receba pedidos no WhatsApp", d: "Mande o link. O cliente escolhe e o pedido chega pronto na sua conversa." },
];

function Tela({ i }: { i: number }) {
  const base = "absolute inset-0 flex flex-col gap-3 p-4 transition-all duration-500";
  const cls = (k: number) => `${base} ${i === k ? "translate-y-0 opacity-100" : i > k ? "-translate-y-6 opacity-0" : "translate-y-6 opacity-0"}`;
  return (
    <div className="relative h-full w-full overflow-hidden rounded-[1.6rem] bg-[#0B1020] text-white">
      <div className={cls(0)}>
        <p className="text-xs text-white/50">Criar conta</p>
        <div className="mt-2 space-y-2">
          {["Nome da loja", "E-mail", "Senha"].map((x) => (<div key={x} className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-xs text-white/50">{x}</div>))}
        </div>
        <div className="mt-2 rounded-xl bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] py-3 text-center text-xs font-semibold">Criar minha loja</div>
        <p className="mt-auto text-center text-[10px] text-white/40">catalogol.com/sualoja</p>
      </div>
      <div className={cls(1)}>
        <p className="text-xs text-white/50">Aparência</p>
        <div className="mt-1 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white/10 text-lg">⚽</div>
          <div><p className="text-xs font-semibold">Minha Loja</p><p className="text-[10px] text-white/40">logo enviada</p></div>
        </div>
        <div className="flex gap-2">{["#0A5CFF", "#16A34A", "#F59E0B", "#E11D48"].map((c, k) => (<span key={c} style={{ background: c }} className={`h-7 w-7 rounded-full ${k === 0 ? "ring-2 ring-white ring-offset-2 ring-offset-[#0B1020]" : ""}`} />))}</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banners/principais/bem-vindo.webp" alt="" className="mt-1 w-full rounded-xl" />
      </div>
      <div className={cls(2)}>
        <p className="text-xs text-white/50">Produtos</p>
        <div className="grid grid-cols-2 gap-2">
          {["flamengo", "corinthians", "palmeiras", "sao-paulo"].map((e) => (
            <div key={e} className="rounded-xl border border-white/10 bg-white/5 p-3 text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/escudos/${e}.webp`} alt="" className="mx-auto h-12 w-12 object-contain" />
              <p className="mt-2 text-[10px] text-white/60">R$ 149,90</p>
            </div>
          ))}
        </div>
      </div>
      <div className={cls(3)}>
        <p className="text-xs text-white/50">WhatsApp</p>
        <div className="mt-1 max-w-[85%] rounded-2xl rounded-tl-sm bg-white/10 p-3 text-[11px] leading-snug">Olá! Quero fazer um pedido:<br />1x Camisa Flamengo I — M<br />1x Camisa Palmeiras — G<br /><b>Total: R$ 299,80</b></div>
        <div className="ml-auto mt-1 max-w-[70%] rounded-2xl rounded-tr-sm bg-[#16A34A] p-3 text-[11px]">Pedido recebido! Já te passo o Pix 🙌</div>
      </div>
    </div>
  );
}

export function Passos() {
  const box = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = box.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      const p = Math.min(0.999, Math.max(0, -r.top / total));
      setI(Math.floor(p * PASSOS.length));
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return (
    <section ref={box} id="como-funciona" className="relative h-[420vh]">
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-5xl items-center gap-6 px-5 md:grid-cols-2">
          <div>
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.25em] text-[#00D4FF]">Como funciona</p>
            <h2 className="text-3xl font-bold leading-tight md:text-5xl">Sua loja no ar em <span className="bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] bg-clip-text text-transparent">4 passos.</span></h2>
            <ol className="mt-6 space-y-2">
              {PASSOS.map((p, k) => (
                <li key={p.n} className={`rounded-2xl border px-4 py-3 transition-all duration-500 ${i === k ? "border-[#0A5CFF]/60 bg-[#0A5CFF]/10" : "border-transparent opacity-40"}`}>
                  <div className="flex items-baseline gap-3"><span className="font-mono text-xs text-[#00D4FF]">{p.n}</span><span className="font-semibold">{p.t}</span></div>
                  <div className={`grid transition-all duration-500 ${i === k ? "grid-rows-[1fr] pt-1" : "grid-rows-[0fr]"}`}><p className="overflow-hidden text-sm text-white/60">{p.d}</p></div>
                </li>
              ))}
            </ol>
          </div>
          <div className="mx-auto shrink-0" style={{ width: "min(270px, calc((100vh - 120px) * 9 / 17))" }}>
            <div className="relative rounded-[2.2rem] border border-white/15 bg-[#05070D] p-2 shadow-[0_0_80px_-10px_#0A5CFF]">
              <div className="aspect-[9/17]"><Tela i={i} /></div>
            </div>
            <div className="mt-4 flex justify-center gap-1.5">{PASSOS.map((p, k) => (<span key={p.n} className={`h-1.5 rounded-full transition-all ${i === k ? "w-6 bg-[#00D4FF]" : "w-1.5 bg-white/20"}`} />))}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
