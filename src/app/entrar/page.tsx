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

  // Links de indicação, de fornecedor (/f/...) e de "criar loja": guarda de onde veio e abre direto na criação de conta.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref"), forn = q.get("f"), plano = q.get("plano");
    try {
      if (ref) localStorage.setItem("catalogol:ref", ref);
      if (forn) localStorage.setItem("catalogol:forn", forn.toLowerCase().slice(0, 40));
      if (plano === "mensal" || plano === "anual") localStorage.setItem("catalogol:plano", plano);
    } catch {}
    if (q.get("modo") === "criar" || ref || forn) setModo("criar");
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
  const campo = "w-full rounded-full border border-zinc-300 bg-white px-5 py-3 text-[15px] outline-none transition focus:border-[#0A5CFF] focus:ring-4 focus:ring-[#0A5CFF]/15";

  const camisas: [string, string, string, string][] = [
    ["liverpool", "Torcedor", "R$ 149,90", "left-[4%] top-[8%] w-56 -rotate-6"],
    ["argentina", "Jogador", "R$ 169,90", "right-[6%] top-[14%] w-64 rotate-3"],
    ["real-madrid", "Retrô", "R$ 139,90", "left-[18%] top-[46%] w-60 rotate-2"],
    ["palmeiras", "Torcedor", "R$ 149,90", "right-[10%] top-[50%] w-52 -rotate-3"],
  ];
  return (
    <main className="ui-marca relative min-h-screen overflow-hidden bg-[#031a4d] text-zinc-900" style={{ colorScheme: "light" }}>
      {/* fundo: azul da marca, linhas de campo e camisas */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0A5CFF] via-[#0646c9] to-[#031a4d]" />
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
        <div className="absolute inset-x-10 bottom-10 rounded-2xl bg-black/25 px-6 py-4 text-lg font-bold text-white backdrop-blur-md">
          Sua loja de camisas de time, pronta para vender online.
        </div>
      </div>

      {/* cartão do login, flutuando à esquerda como na Nuvemshop */}
      <div className="relative z-10 flex min-h-screen items-center px-4 py-8 sm:px-8 lg:pl-[7%]">
        <div className="flex w-full max-w-[460px] flex-col rounded-[28px] bg-white p-8 shadow-2xl shadow-black/30 sm:p-10 lg:min-h-[640px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-8 w-auto self-start" />

          <div className="mt-auto pt-12">
            <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{entrar ? "Que bom ter você aqui!" : "Criar loja grátis"}</h1>
            <p className="mt-1.5 text-[15px] text-zinc-500">{entrar ? "Entre para gerenciar sua loja e seus pedidos." : "Tudo o que você precisa para vender suas camisas."}</p>

            {indicador && !entrar && <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">🎁 Você foi indicado por <b>{indicador}</b>.</p>}

            <form onSubmit={enviar} className="mt-6 space-y-3.5">
              <input className={campo} type="email" required autoComplete="email" aria-label="E-mail" placeholder="Seu e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
              <div className="relative">
                <input className={`${campo} pr-20`} type={ver ? "text" : "password"} required minLength={6} autoComplete={entrar ? "current-password" : "new-password"} aria-label="Senha" placeholder={entrar ? "Sua senha" : "Crie uma senha (mínimo 6 caracteres)"} value={senha} onChange={(e) => setSenha(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-500 hover:text-zinc-800">
                  {ver ? "Ocultar" : "Mostrar"}
                </button>
              </div>

              {msg && <p className={`rounded-xl px-4 py-3 text-sm ${/Conta criada/.test(msg) ? "bg-sky-50 text-sky-800" : "bg-red-50 text-red-700"}`}>{msg}</p>}

              <button disabled={carregando} className="w-full rounded-full bg-[#0A5CFF] py-3.5 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:bg-[#0848cc] disabled:opacity-60">
                {carregando ? "Aguarde..." : entrar ? "Entrar no painel" : "Criar minha conta"}
              </button>
            </form>
          </div>

          <p className="mt-auto pt-12 text-center text-sm text-[#0A5CFF]">
            {entrar ? "Ainda não tem uma loja? " : "Já tem uma loja? "}
            <button className="font-semibold underline-offset-2 hover:underline" onClick={() => { setModo(entrar ? "criar" : "entrar"); setMsg(""); }}>
              {entrar ? "Criar agora ›" : "Acessar agora ›"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}
