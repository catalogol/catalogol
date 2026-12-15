"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { trackPlataforma } from "@/lib/pixel-plataforma";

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

const FRASES: [string, string][] = [
  ["Tudo pra vender", "em um só lugar."],
  ["Sua loja online,", "pronta em minutos."],
  ["Pix e cartão", "direto no seu site."],
  ["Seu catálogo,", "do seu jeito."],
];
type Pilula = { t: string; tipo?: "claro" | "escuro" };
const FAIXA_1: Pilula[] = [{ t: "#LojaOnline" }, { t: "#Catálogo" }, { t: "#Pedidos" }, { t: "#Estoque" }, { t: "#MeuSite" }, { t: "#CamisasDeTime" }];
const FAIXA_2: Pilula[] = [{ t: "Pix", tipo: "claro" }, { t: "#Cartão" }, { t: "Checkout", tipo: "escuro" }, { t: "#Cupons" }, { t: "#Rastreio" }, { t: "#Parcelamento" }];
const FAIXA_3: Pilula[] = [{ t: "#SemComplicação" }, { t: "#PagamentoNoSite" }, { t: "#Banners" }, { t: "#TimesELigas" }, { t: "#Domínio" }, { t: "#Vitrine" }];

/** Faixa que rola sem parar para um lado (r = para a direita, l = para a esquerda). */
function Faixa({ itens, dir, seg }: { itens: Pilula[]; dir: "l" | "r"; seg: number }) {
  const lista = [...itens, ...itens, ...itens, ...itens];
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(to_right,transparent,#000_8%,#000_92%,transparent)]" aria-hidden>
      <div className="flex w-max" style={{ animation: `cl-marq ${seg}s linear infinite`, animationDirection: dir === "r" ? "reverse" : "normal" }}>
        {lista.map((p, i) => (
          <span key={i} className={`mr-3 whitespace-nowrap rounded-full px-7 py-4 text-lg font-extrabold lg:mr-4 lg:px-10 lg:py-5 lg:text-2xl ${p.tipo === "claro" ? "bg-white text-zinc-900" : p.tipo === "escuro" ? "border border-white/15 bg-black text-white" : "border border-white/10 bg-white/[0.08] text-white/95"}`}>{p.t}</span>
        ))}
      </div>
    </div>
  );
}

export default function Entrar() {
  const router = useRouter();
  const [modo, setModo] = useState<"entrar" | "criar" | "esqueci">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [ver, setVer] = useState(false);
  const [indicador, setIndicador] = useState("");
  const [etapa, setEtapa] = useState<"inicio" | "form">("inicio");
  const [frase, setFrase] = useState(0);

  // As frases de baixo se alternam sozinhas.
  useEffect(() => {
    const t = setInterval(() => setFrase((f) => (f + 1) % FRASES.length), 3200);
    return () => clearInterval(t);
  }, []);

  // Pixel do Catalogol: visita à tela de cadastro/login.
  useEffect(() => { trackPlataforma("PageView"); }, []);

  // Links de indicação, de fornecedor (/f/...) e de "criar loja": guarda de onde veio e abre direto na criação de conta.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const ref = q.get("ref"), forn = q.get("f"), plano = q.get("plano");
    try {
      if (ref) localStorage.setItem("catalogol:ref", ref);
      if (forn) localStorage.setItem("catalogol:forn", forn.toLowerCase().slice(0, 40));
      if (plano === "mensal" || plano === "anual") localStorage.setItem("catalogol:plano", plano);
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.get("modo") === "criar" || ref || forn) { setModo("criar"); setEtapa("form"); }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (q.get("modo") === "entrar") setEtapa("form");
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
      else if (!data.session) { trackPlataforma("CompleteRegistration"); setMsg("Conta criada. Confirme pelo e-mail que enviamos e depois entre."); }
      else { trackPlataforma("CompleteRegistration", {}, data.user?.id); router.push("/painel"); }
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
    <main className="fixed inset-0 h-dvh overflow-y-auto bg-[#070b1a] text-white">
      <style>{`@keyframes cl-marq{from{transform:translateX(0)}to{transform:translateX(-50%)}}@keyframes cl-frase{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){[style*="cl-marq"]{animation:none!important}}`}</style>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_45%_at_30%_38%,rgba(10,92,255,.45),transparent_70%),radial-gradient(50%_40%_at_85%_80%,rgba(124,58,237,.35),transparent_70%)]" />
      <div className={`relative mx-auto flex min-h-dvh w-full flex-col px-6 py-8 sm:px-10 ${etapa === "inicio" ? "max-w-2xl lg:max-w-none lg:px-16 lg:py-10" : "max-w-2xl"}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/wordmark-branco.png" alt="Catalogol" className="h-9 w-auto self-start lg:h-11" />

        {etapa === "inicio" ? (
          <>
            <div className="-mx-6 my-auto space-y-3 py-10 sm:-mx-10 lg:-mx-16 lg:space-y-5 lg:py-14">
              <Faixa itens={FAIXA_1} dir="l" seg={38} />
              <Faixa itens={FAIXA_2} dir="r" seg={44} />
              <Faixa itens={FAIXA_3} dir="l" seg={50} />
            </div>
            <div className="pb-4 lg:mx-auto lg:w-full lg:max-w-3xl lg:text-center">
              <h1 key={frase} className="min-h-[7.5rem] text-[44px] font-extrabold leading-[1.05] tracking-tight sm:min-h-[8.5rem] sm:text-6xl lg:min-h-[10rem] lg:text-7xl" style={{ animation: "cl-frase .6s ease both" }} aria-live="polite">
                {FRASES[frase][0]} <span className="text-white/45">{FRASES[frase][1]}</span>
              </h1>
              <button type="button" onClick={() => { setModo("criar"); setEtapa("form"); }} className="mt-8 w-full rounded-full bg-[#3b6cff] py-5 text-lg font-bold lg:mt-10 lg:w-72 text-white shadow-lg shadow-[#3b6cff]/30 transition hover:bg-[#2f5de6]">Criar minha loja</button>
              <button type="button" onClick={() => { setModo("entrar"); setEtapa("form"); }} className="mt-3 w-full rounded-full border border-white/20 bg-transparent py-5 text-lg font-bold lg:ml-4 lg:mt-10 lg:w-72 text-white transition hover:bg-white/10">Já tenho conta</button>
              <p className="mt-6 text-center text-xs text-white/40"><a href="/termos" className="hover:text-white/70">Termos</a> · <a href="/privacidade" className="hover:text-white/70">Privacidade</a> · <a href="/cookies" className="hover:text-white/70">Cookies</a></p>
            </div>
          </>
        ) : (
          <div className="my-auto py-8">
            <div className="mx-auto w-full max-w-[440px] rounded-3xl bg-white p-7 text-zinc-900 shadow-2xl sm:p-9" style={{ colorScheme: "light" }}>
              <div className="w-full">
          {!esqueci && (
            <div className="mb-6 flex items-center justify-between">
              <button type="button" onClick={() => { setEtapa("inicio"); setMsg(""); }} className="text-sm font-semibold text-zinc-400 hover:text-zinc-700">← Voltar</button>
              <div className="flex gap-6">
              <button type="button" onClick={() => { setModo("entrar"); setMsg(""); }} className={aba(entrar)}>Login</button>
              <button type="button" onClick={() => { setModo("criar"); setMsg(""); }} className={aba(criar)}>Cadastrar</button>
              </div>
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
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
