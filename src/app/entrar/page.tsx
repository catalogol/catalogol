"use client";
import { useState } from "react";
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
  const campo = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/15";

  return (
    <main className="grid min-h-screen bg-white text-zinc-900 lg:grid-cols-2" style={{ colorScheme: "light" }}>
      {/* lado da marca */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-900 via-emerald-800 to-emerald-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-lime-400/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-xl font-black text-emerald-800">C</span>
          <span className="text-xl font-extrabold tracking-tight">Catalogol</span>
        </div>

        <div className="relative max-w-md space-y-6">
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">Seu catálogo de camisas de time, pronto para vender no WhatsApp.</h2>
          <ul className="space-y-3 text-emerald-50/90">
            {["Importe os produtos direto do Yupoo", "Escudos e fotos padronizados, sem trabalho", "Banners, logo e cores da sua marca", "O cliente monta o pedido e envia no WhatsApp"].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-emerald-400 text-xs font-bold text-emerald-950">✓</span>
                {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative flex items-end gap-3">
          {[["Torcedor", "R$ 149,90"], ["Jogador", "R$ 169,90"], ["Retrô", "R$ 139,90"]].map(([c, p], i) => (
            <div key={c} className="w-28 rotate-0 rounded-2xl bg-white/95 p-2 text-zinc-900 shadow-xl" style={{ transform: `translateY(${i === 1 ? -14 : 0}px)` }}>
              <div className="relative aspect-square rounded-xl bg-gradient-to-br from-zinc-200 to-zinc-100">
                <span className="absolute left-1.5 top-1.5 rounded-full bg-black/80 px-2 py-0.5 text-[9px] font-bold text-white">{c}</span>
                <span className="absolute inset-0 grid place-items-center text-3xl">👕</span>
              </div>
              <p className="mt-1.5 text-xs font-extrabold text-emerald-700">{p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* formulário */}
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-800 text-lg font-black text-white">C</span>
            <span className="text-lg font-extrabold tracking-tight">Catalogol</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight">{entrar ? "Bem-vindo de volta" : "Crie sua conta"}</h1>
          <p className="mt-2 text-zinc-500">{entrar ? "Entre para gerenciar seu catálogo e seus pedidos." : "Comece a montar o catálogo da sua loja em minutos."}</p>

          <div className="mt-6 grid grid-cols-2 rounded-xl bg-zinc-100 p-1 text-sm font-semibold">
            {(["entrar", "criar"] as const).map((m) => (
              <button key={m} type="button" onClick={() => { setModo(m); setMsg(""); }} className={`rounded-lg py-2 transition ${modo === m ? "bg-white shadow-sm" : "text-zinc-500"}`}>
                {m === "entrar" ? "Entrar" : "Criar conta"}
              </button>
            ))}
          </div>

          <form onSubmit={enviar} className="mt-6 space-y-4">
            <label className="block text-sm font-medium">
              E-mail
              <input className={`${campo} mt-1.5`} type="email" required autoComplete="email" placeholder="voce@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block text-sm font-medium">
              Senha
              <div className="relative mt-1.5">
                <input className={`${campo} pr-20`} type={ver ? "text" : "password"} required minLength={6} autoComplete={entrar ? "current-password" : "new-password"} placeholder={entrar ? "Sua senha" : "Mínimo de 6 caracteres"} value={senha} onChange={(e) => setSenha(e.target.value)} />
                <button type="button" onClick={() => setVer(!ver)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-500 hover:text-zinc-800">
                  {ver ? "Ocultar" : "Mostrar"}
                </button>
              </div>
            </label>

            {msg && (
              <p className={`rounded-xl px-4 py-3 text-sm ${/Conta criada/.test(msg) ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>{msg}</p>
            )}

            <button disabled={carregando} className="w-full rounded-xl bg-emerald-700 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-emerald-700/25 transition hover:bg-emerald-800 disabled:opacity-60">
              {carregando ? "Aguarde..." : entrar ? "Entrar no painel" : "Criar minha conta"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-zinc-500">
            {entrar ? "Ainda não tem conta? " : "Já tem conta? "}
            <button className="font-semibold text-emerald-700 underline-offset-2 hover:underline" onClick={() => { setModo(entrar ? "criar" : "entrar"); setMsg(""); }}>
              {entrar ? "Criar agora" : "Entrar"}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
