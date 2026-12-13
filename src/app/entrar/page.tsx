"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

function traduz(m: string): string {
  if (/invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos e tente de novo.";
  if (/already registered|already been registered/i.test(m)) return "Este e-mail já tem conta. Use Entrar.";
  if (/invalid api key|apikey/i.test(m)) return "Configuração do site incompleta (chave do Supabase). Avise o suporte.";
  return m;
}

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [ver, setVer] = useState(false);
  const [indicador, setIndicador] = useState("");
  const [etapa, setEtapa] = useState<"inicio" | "form">("inicio");

  // Links de indicação, de fornecedor (/f/...) e de "criar loja": guarda de onde veio e abre direto na criação de conta.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref"), forn = q.get("f"), plano = q.get("plano");
    try {
      if (ref) localStorage.setItem("catalogol:ref", ref);
      if (forn) localStorage.setItem("catalogol:forn", forn.toLowerCase().slice(0, 40));
      if (plano === "mensal" || plano === "anual") localStorage.setItem("catalogol:plano", plano);
    } catch {}
    if (q.get("modo") === "criar" || ref || forn) { setModo("criar"); setEtapa("form"); }
    if (ref) supabaseBrowser().rpc("nome_indicador", { p_slug: ref }).then(({ data }: { data: string | null }) => setIndicador(data ?? ""), () => {});
  }, []);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setMsg("");
    const db = supabaseBrowser();
    if (modo === "criar") {
      const { data, error } = await db.auth.signUp({ email, password: senha });
      if (error) setMsg(traduz(error.message));
      else if (!data.session) setMsg("Conta criada. Confirme pelo e-mail que enviamos e depois entre.");
      else router.push("/painel");
    } else {
      const { error } = await db.auth.signInWithPassword({ email, password: senha });
      if (error) setMsg(traduz(error.message));
      else router.push("/painel");
    }
    setCarregando(false);
  }

  const entrar = modo === "entrar";
  const campo = "w-full rounded-full border border-white/25 bg-white/10 px-5 py-3.5 text-[15px] text-white outline-none backdrop-blur-sm transition placeholder:text-white/55 focus:border-white focus:bg-white/15";
  const botao = "flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-[15px] font-bold transition disabled:opacity-60";

  const camisas: [string, string, string, string][] = [
    ["liverpool", "Torcedor", "R$ 149,90", "left-[4%] top-[8%] w-56 -rotate-6"],
    ["argentina", "Jogador", "R$ 169,90", "right-[6%] top-[14%] w-64 rotate-3"],
    ["real-madrid", "Retrô", "R$ 139,90", "left-[18%] top-[46%] w-60 rotate-2"],
    ["palmeiras", "Torcedor", "R$ 149,90", "right-[10%] top-[50%] w-52 -rotate-3"],
  ];
  return (
    <main className="ui-marca fixed inset-0 h-dvh overflow-hidden bg-[#031a4d] text-white" style={{ colorScheme: "light" }}>
      {/* fundo: azul da marca, linhas de campo e camisas */}
      <div className="absolute inset-0 bg-gradient-to-b from-[#0A5CFF] via-[#0646c9] to-[#031a4d]" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.12]" viewBox="0 0 1000 700" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g fill="none" stroke="#fff" strokeWidth="2"><line x1="0" y1="350" x2="1000" y2="350" /><circle cx="640" cy="350" r="120" /><rect x="820" y="190" width="200" height="320" /><rect x="920" y="280" width="100" height="140" /></g>
      </svg>
      <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#00D4FF]/25 blur-3xl" />
      <div className="absolute -bottom-32 left-1/3 h-96 w-96 rounded-full bg-[#0A5CFF]/40 blur-3xl" />
      <div className="absolute inset-y-0 right-0 hidden w-[58%] lg:block" aria-hidden>
        {camisas.map(([f, c, pr, pos]) => (
          <div key={f} className={`absolute rounded-3xl bg-white/95 p-3 shadow-2xl shadow-black/30 ${pos}`}>
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-zinc-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/camisas/${f}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute left-2 top-2 rounded-full bg-black/80 px-2.5 py-1 text-[10px] font-bold text-white">{c}</span>
            </div>
            <p className="mt-2 px-1 text-sm font-extrabold text-[#0A5CFF]">{pr}</p>
          </div>
        ))}
      </div>

      {/* sem cartão e sem texto: logo e botões direto sobre o fundo */}
      <div className={`relative z-10 flex h-full flex-col px-6 pb-8 pt-10 lg:pl-[7%] lg:pr-0 ${etapa === "inicio" ? "justify-between" : "justify-center gap-10"}`}>
        {etapa === "form" && (
          <button type="button" onClick={() => { setEtapa("inicio"); setMsg(""); }} aria-label="Voltar" className="absolute left-6 top-10 grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl backdrop-blur-sm transition hover:bg-white/20">‹</button>
        )}
        <div className="mx-auto w-full max-w-[380px] lg:mx-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-branco.png" alt="Catalogol" className="mx-auto h-9 w-auto lg:mx-0 lg:h-11" />
        </div>

        {etapa === "inicio" && (
          <div className="relative mx-auto h-[340px] w-full max-w-[340px] lg:hidden [@media(max-height:760px)]:h-[250px] [@media(max-height:760px)]:scale-[.74]" aria-hidden>
            <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00D4FF]/35 blur-3xl" />
            {([["real-madrid", "Retrô", "R$ 139,90", "left-0 top-14 -rotate-[11deg]"], ["palmeiras", "Torcedor", "R$ 149,90", "right-0 top-14 rotate-[11deg]"], ["liverpool", "Torcedor", "R$ 149,90", "left-1/2 top-0 z-10 -translate-x-1/2 scale-110"]] as const).map(([f, c, pr, pos]) => (
              <div key={f} className={`absolute w-[156px] rounded-[22px] bg-white p-2 shadow-2xl shadow-black/40 ${pos}`}>
                <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-zinc-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/camisas/${f}.webp`} alt="" className="absolute inset-0 h-full w-full object-cover" />
                  <span className="absolute left-1.5 top-1.5 rounded-full bg-black/80 px-2 py-0.5 text-[9px] font-bold text-white">{c}</span>
                </div>
                <p className="mt-1.5 px-1 text-sm font-extrabold text-[#0A5CFF]">{pr}</p>
              </div>
            ))}
          </div>
        )}

        <div className="mx-auto w-full max-w-[380px] lg:mx-0">
          {indicador && !entrar && <p className="mb-4 rounded-2xl bg-white/15 px-4 py-3 text-sm font-semibold backdrop-blur-sm">🎁 Você foi indicado por <b>{indicador}</b>.</p>}

          {etapa === "inicio" ? (
            <div className="space-y-3">
              <button type="button" onClick={() => { setModo("entrar"); setEtapa("form"); }} className={`${botao} bg-white text-[#0646c9] shadow-lg shadow-black/20 hover:bg-white/90`}>
                Entrar com e-mail
              </button>
              <button type="button" onClick={() => { setModo("criar"); setEtapa("form"); }} className={`${botao} border border-white/30 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20`}>
                Criar loja grátis
              </button>
            </div>
          ) : (
            <form onSubmit={enviar} className="space-y-3">
              <input className={campo} type="email" required autoFocus autoComplete="email" aria-label="E-mail" placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className="relative">
                <input className={`${campo} pr-20`} type={ver ? "text" : "password"} required minLength={6} autoComplete={entrar ? "current-password" : "new-password"} aria-label="Senha" placeholder={entrar ? "Sua senha" : "Crie uma senha (mínimo 6 caracteres)"} value={senha} onChange={(e) => setSenha(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-white/70 hover:text-white">
                  {ver ? "Ocultar" : "Mostrar"}
                </button>
              </div>
              {msg && <p className={`rounded-2xl px-4 py-3 text-sm ${/Conta criada/.test(msg) ? "bg-sky-50 text-sky-800" : "bg-red-50 text-red-700"}`}>{msg}</p>}
              <button disabled={carregando} className={`${botao} bg-white text-[#0646c9] shadow-lg shadow-black/20 hover:bg-white/90`}>
                {carregando ? "Aguarde..." : entrar ? "Entrar" : "Criar minha conta"}
              </button>
              <button type="button" onClick={() => { setModo(entrar ? "criar" : "entrar"); setMsg(""); }} className="w-full pt-2 text-center text-sm font-semibold text-white/80 underline-offset-2 hover:text-white hover:underline">
                {entrar ? "Criar loja grátis" : "Já tenho conta"}
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
