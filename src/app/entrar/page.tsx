"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

/** Login social: ligue cada um aqui só depois de ativar o provedor no Supabase (Authentication → Providers). */
const LOGIN_GOOGLE = false;
const LOGIN_APPLE = false;

function traduz(m: string): string {
  if (/invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/email not confirmed/i.test(m)) return "Confirme seu e-mail pelo link que enviamos e tente de novo.";
  if (/already registered|already been registered/i.test(m)) return "Este e-mail já tem conta. Use Entrar.";
  if (/invalid api key|apikey/i.test(m)) return "Configuração do site incompleta (chave do Supabase). Avise o suporte.";
  if (/provider is not enabled|unsupported provider/i.test(m)) return "Este tipo de login ainda não está disponível. Use e-mail e senha.";
  if (/rate limit|too many/i.test(m)) return "Muitas tentativas. Espere alguns minutos e tente de novo.";
  return m;
}

const recursos: [string, string][] = [
  ["Catálogo pronto com ligas e escudos", "Cadastre seus produtos e organize por time, liga e categoria."],
  ["Pix e cartão direto no seu site", "Seu cliente paga na hora e você acompanha tudo pelo painel."],
  ["Pedidos, cupons e frete em um só lugar", "Gerencie a loja inteira sem precisar de programador."],
  ["Seu endereço próprio", "seunome.catalogol.com com a sua marca, cores e banners."],
];

const IconeGoogle = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
    <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.57-5.17 3.57-8.81z" />
    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.71-4.94H1.28v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.29 14.3a7.2 7.2 0 0 1 0-4.6v-3.1H1.28a12 12 0 0 0 0 10.8l4.01-3.1z" />
    <path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.43-3.43C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4.01 3.1C6.23 6.86 8.88 4.75 12 4.75z" />
  </svg>
);
const IconeApple = () => (
  <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden fill="currentColor">
    <path d="M16.37 1.43c0 1.14-.46 2.22-1.2 3-.8.84-2.1 1.5-3.15 1.4-.13-1.1.42-2.25 1.15-3 .84-.86 2.24-1.5 3.2-1.4zM20.5 17.1c-.6 1.37-.9 1.98-1.67 3.2-1.08 1.7-2.6 3.8-4.5 3.82-1.68.02-2.11-1.1-4.4-1.08-2.28.01-2.76 1.1-4.45 1.08-1.9-.02-3.35-1.93-4.43-3.63C-1.9 15.7-.4 9.3 3.5 7.1c1.38-.78 3.07-1.2 4.67-1.2 1.76 0 2.87 1.1 4.33 1.1 1.4 0 2.26-1.1 4.3-1.1 1.43 0 3 .67 4.1 1.83-3.6 1.98-3.02 7.12.1 9.37z" />
  </svg>
);

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "criar" | "esqueci">("entrar");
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
    if (modo === "esqueci") {
      const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/entrar/nova-senha` });
      setMsg(error ? traduz(error.message) : "Se esse e-mail tiver conta, enviamos o link para criar uma nova senha. Confira também o spam.");
    } else if (modo === "criar") {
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

  async function social(provider: "google" | "apple") {
    setMsg("");
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider, options: { redirectTo: `${window.location.origin}/painel`, ...(provider === "apple" ? { scopes: "name email" } : {}) } });
    if (error) setMsg(traduz(error.message));
  }

  const entrar = modo === "entrar", criar = modo === "criar", esqueci = modo === "esqueci";
  const campo = "w-full rounded-xl border border-zinc-200 bg-white py-3.5 pl-11 pr-4 text-[15px] text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-[#0A5CFF] focus:ring-4 focus:ring-[#0A5CFF]/10";
  const aba = (ativa: boolean) => `pb-1.5 text-[15px] font-semibold transition ${ativa ? "border-b-2 border-[#0A5CFF] text-[#0A5CFF]" : "text-zinc-400 hover:text-zinc-600"}`;
  const social_ = LOGIN_GOOGLE || LOGIN_APPLE;

  return (
    <main className="fixed inset-0 grid h-dvh overflow-y-auto bg-white text-zinc-900 lg:grid-cols-[1.05fr_1fr] lg:overflow-hidden" style={{ colorScheme: "light" }}>
      {/* painel da marca (só no computador) */}
      <section className="relative m-5 hidden overflow-hidden rounded-[32px] bg-gradient-to-b from-[#0A5CFF] via-[#0646c9] to-[#031a4d] text-white lg:block">
        <svg className="absolute inset-0 h-full w-full opacity-[0.12]" viewBox="0 0 700 900" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <g fill="none" stroke="#fff" strokeWidth="2"><line x1="0" y1="450" x2="700" y2="450" /><circle cx="350" cy="450" r="110" /><rect x="-2" y="300" width="130" height="300" /><rect x="572" y="300" width="130" height="300" /></g>
        </svg>
        <div className="absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#00D4FF]/25 blur-3xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/wordmark-branco.png" alt="Catalogol" className="absolute left-9 top-9 h-9 w-auto" />
        <ul className="absolute inset-x-9 top-[24%] space-y-7">
          {recursos.map(([t, d]) => (
            <li key={t} className="flex gap-4">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 ring-1 ring-white/25">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              </span>
              <div>
                <p className="text-[17px] font-bold leading-snug">{t}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-white/70">{d}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="absolute inset-x-9 bottom-9">
          <h2 className="text-[34px] font-extrabold leading-[1.1] tracking-tight">Sua loja online de camisas, pronta em minutos.</h2>
          <p className="mt-3 max-w-md text-[15px] text-white/75">Catálogo, pedidos e pagamento por Pix e cartão no seu próprio site.</p>
        </div>
      </section>

      {/* formulário */}
      <section className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-[420px]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="mb-8 h-8 w-auto lg:hidden" />
          {!esqueci && (
            <div className="mb-8 flex justify-end gap-6">
              <button type="button" onClick={() => { setModo("entrar"); setMsg(""); }} className={aba(entrar)}>Login</button>
              <button type="button" onClick={() => { setModo("criar"); setMsg(""); }} className={aba(criar)}>Cadastrar</button>
            </div>
          )}

          <h1 className="text-center text-[28px] font-extrabold tracking-tight">{esqueci ? "Nova senha" : entrar ? "Bem-vindo(a)!" : "Crie sua conta"}</h1>
          <p className="mb-8 mt-1.5 text-center text-[15px] text-zinc-500">{esqueci ? "Digite seu e-mail e enviamos um link para criar uma nova senha." : entrar ? "Faça o login para acessar a sua conta" : "Crie sua conta e monte a sua loja online"}</p>

          {indicador && criar && <p className="mb-4 rounded-xl bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-800">🎁 Você foi indicado por <b>{indicador}</b>.</p>}

          <form onSubmit={enviar} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-zinc-700">E-mail</label>
              <div className="relative">
                <svg className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                <input id="email" className={campo} type="email" required autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
            </div>
            {!esqueci && (
              <div>
                <label htmlFor="senha" className="mb-1.5 block text-xs font-semibold text-zinc-700">Senha</label>
                <div className="relative">
                  <svg className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
                  <input id="senha" className={`${campo} pr-20`} type={ver ? "text" : "password"} required minLength={6} autoComplete={entrar ? "current-password" : "new-password"} placeholder={entrar ? "Sua senha" : "Crie uma senha (mínimo 6 caracteres)"} value={senha} onChange={(e) => setSenha(e.target.value)} />
                  <button type="button" onClick={() => setVer(!ver)} className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-500 hover:text-zinc-800">{ver ? "Ocultar" : "Mostrar"}</button>
                </div>
              </div>
            )}
            {entrar && <div className="text-right"><button type="button" onClick={() => { setModo("esqueci"); setMsg(""); }} className="text-xs font-semibold text-[#0A5CFF] hover:underline">Esqueci minha senha</button></div>}
            {msg && <p className={`rounded-xl px-4 py-3 text-sm ${/Conta criada|enviamos o link/.test(msg) ? "bg-sky-50 text-sky-800" : "bg-red-50 text-red-700"}`}>{msg}</p>}
            <button disabled={carregando} className="w-full rounded-xl bg-[#0A5CFF] py-3.5 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/25 transition hover:bg-[#0846c9] disabled:opacity-60">
              {carregando ? "Aguarde..." : esqueci ? "Enviar link" : entrar ? "Entrar" : "Criar minha conta"}
            </button>
          </form>

          {esqueci && <button type="button" onClick={() => { setModo("entrar"); setMsg(""); }} className="mt-5 w-full text-center text-sm font-semibold text-zinc-500 hover:text-zinc-800">Voltar para o login</button>}

          {!esqueci && social_ && (
            <>
              <div className="my-6 flex items-center gap-4 text-sm text-zinc-400"><span className="h-px flex-1 bg-zinc-200" />ou<span className="h-px flex-1 bg-zinc-200" /></div>
              <div className="flex justify-center gap-4">
                {LOGIN_GOOGLE && <button type="button" onClick={() => social("google")} aria-label="Continuar com Google" title="Continuar com Google" className="grid h-14 w-14 place-items-center rounded-full border border-zinc-200 bg-white transition hover:bg-zinc-50"><IconeGoogle /></button>}
                {LOGIN_APPLE && <button type="button" onClick={() => social("apple")} aria-label="Continuar com Apple" title="Continuar com Apple" className="grid h-14 w-14 place-items-center rounded-full border border-zinc-200 bg-white text-black transition hover:bg-zinc-50"><IconeApple /></button>}
              </div>
            </>
          )}
          {criar && <p className="mt-4 text-center text-xs text-zinc-400">Ao criar a conta, você concorda com os <a href="/termos" target="_blank" className="underline hover:text-zinc-600">Termos de Serviço</a> e a <a href="/privacidade" target="_blank" className="underline hover:text-zinc-600">Política de Privacidade</a>.</p>}
          {!esqueci && (
            <p className="mt-6 text-center text-sm text-zinc-500">
              {entrar ? "Ainda não possui uma conta? " : "Já tem conta? "}
              <button type="button" onClick={() => { setModo(entrar ? "criar" : "entrar"); setMsg(""); }} className="font-semibold text-[#0A5CFF] hover:underline">{entrar ? "Crie agora" : "Entrar"}</button>
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
