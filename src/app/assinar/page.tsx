"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { slugify } from "@/lib/format";
import { brl } from "@/lib/format";
import { PRECO_ANUAL, PRECO_MENSAL } from "../_landing/config";

type Plano = "mensal" | "anual";
const campo = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-[#0A5CFF] focus:ring-4 focus:ring-[#0A5CFF]/15";

const mascaraCpf = (v: string) => v.replace(/\D/g, "").slice(0, 11).replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
const mascaraTel = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.length <= 2 ? d : d.length <= 7 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
};

export default function Assinar() {
  return <Suspense><Checkout /></Suspense>;
}

function Checkout() {
  const router = useRouter();
  const params = useSearchParams();
  const [plano, setPlano] = useState<Plano>(params.get("plano") === "anual" ? "anual" : "mensal");
  const [f, setF] = useState({ nome: "", slug: "", email: "", senha: "", whatsapp: "", cpf: "" });
  const [slugMexido, setSlugMexido] = useState(false);
  const [ver, setVer] = useState(false);
  const [msg, setMsg] = useState("");
  const [entrarLink, setEntrarLink] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const ref = params.get("ref");
    if (ref) try { localStorage.setItem("catalogol:ref", ref); } catch {}
    const forn = params.get("f");
    if (forn) try { localStorage.setItem("catalogol:forn", forn); } catch {}
  }, [params]);

  const set = (k: keyof typeof f, v: string) => setF((o) => ({ ...o, [k]: v, ...(k === "nome" && !slugMexido ? { slug: slugify(v) } : {}) }));
  const valor = plano === "anual" ? PRECO_ANUAL : PRECO_MENSAL;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setEntrarLink(false);
    setEnviando(true);
    let ref = "", forn = "";
    try { ref = localStorage.getItem("catalogol:ref") ?? ""; forn = localStorage.getItem("catalogol:forn") ?? ""; } catch {}
    const r = await fetch("/api/assinar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, plano, ref, forn }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      setMsg(d.erro ?? "Não consegui concluir. Tente de novo.");
      setEntrarLink(!!d.entrar);
      return setEnviando(false);
    }
    try { localStorage.removeItem("catalogol:ref"); localStorage.removeItem("catalogol:forn"); } catch {}
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: f.email.trim().toLowerCase(), password: f.senha });
    if (error) return router.push("/entrar");
    router.push("/painel/assinatura?novo=1");
  }

  return (
    <main className="ui-marca min-h-screen bg-zinc-50 px-4 py-8 text-zinc-900 sm:py-14" style={{ colorScheme: "light" }}>
      <div className="mx-auto max-w-5xl">
        <Link href="/" className="inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-7 w-auto" />
        </Link>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
          <form onSubmit={enviar} className="space-y-5 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Monte sua loja</h1>
              <p className="mt-1.5 text-sm text-zinc-500">Preencha seus dados. O pagamento é feito por Pix no próximo passo e o acesso é liberado assim que for confirmado.</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(["mensal", "anual"] as Plano[]).map((p) => (
                <button key={p} type="button" onClick={() => setPlano(p)} className={`rounded-xl border-2 px-4 py-3 text-left transition ${plano === p ? "border-[#0A5CFF] bg-[#0A5CFF]/5" : "border-zinc-200"}`}>
                  <span className="block text-sm font-extrabold capitalize">{p}</span>
                  <span className="block text-base font-extrabold">{brl(p === "anual" ? PRECO_ANUAL : PRECO_MENSAL)}<span className="text-xs font-semibold text-zinc-500"> / {p === "anual" ? "ano" : "mês"}</span></span>
                  {p === "anual" && <span className="block text-xs font-semibold text-emerald-700">{brl(PRECO_ANUAL / 12)} por mês</span>}
                </button>
              ))}
            </div>

            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-widest text-zinc-400">Sobre você</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">CPF
                  <input className={`${campo} mt-1.5`} required inputMode="numeric" placeholder="000.000.000-00" value={f.cpf} onChange={(e) => set("cpf", mascaraCpf(e.target.value))} />
                </label>
                <label className="block text-sm font-medium">WhatsApp
                  <input className={`${campo} mt-1.5`} required inputMode="tel" autoComplete="tel" placeholder="(21) 99999-9999" value={f.whatsapp} onChange={(e) => set("whatsapp", mascaraTel(e.target.value))} />
                </label>
              </div>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-widest text-zinc-400">Sua loja</legend>
              <p className="-mt-1 rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-500">Pode ficar tranquilo: o nome e o endereço da loja podem ser alterados depois, no painel.</p>
              <label className="block text-sm font-medium">Nome da loja
                <input className={`${campo} mt-1.5`} required placeholder="Ex.: Mantos do Zé" value={f.nome} onChange={(e) => set("nome", e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Domínio da loja
                <div className="mt-1.5 flex items-center rounded-xl border border-zinc-300 bg-white focus-within:border-[#0A5CFF] focus-within:ring-4 focus-within:ring-[#0A5CFF]/15">
                  <input className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-[15px] outline-none" required placeholder="mantosdoze" value={f.slug} onChange={(e) => { setSlugMexido(true); setF((o) => ({ ...o, slug: slugify(e.target.value) })); }} />
                  <span className="pr-4 text-sm text-zinc-400">.catalogol.com</span>
                </div>
              </label>
            </fieldset>

            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-widest text-zinc-400">Seu acesso</legend>
              <label className="block text-sm font-medium">E-mail
                <input className={`${campo} mt-1.5`} type="email" required autoComplete="email" placeholder="voce@exemplo.com" value={f.email} onChange={(e) => set("email", e.target.value)} />
              </label>
              <label className="block text-sm font-medium">Senha
                <div className="relative mt-1.5">
                  <input className={`${campo} pr-20`} type={ver ? "text" : "password"} required minLength={6} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" value={f.senha} onChange={(e) => set("senha", e.target.value)} />
                  <button type="button" onClick={() => setVer(!ver)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-zinc-500 hover:text-zinc-800">{ver ? "Ocultar" : "Mostrar"}</button>
                </div>
              </label>
            </fieldset>

            {msg && (
              <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                {msg} {entrarLink && <Link href="/entrar" className="font-bold underline">Entrar</Link>}
              </p>
            )}

            <button disabled={enviando} className="w-full rounded-xl bg-gradient-to-r from-[#0A5CFF] to-[#00D4FF] py-4 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:opacity-90 disabled:opacity-60">
              {enviando ? "Criando sua loja..." : `Continuar para o pagamento · ${brl(valor)}`}
            </button>
            <p className="text-center text-xs text-zinc-400">Já tem conta? <Link href="/entrar" className="font-semibold text-[#0A5CFF]">Entrar</Link></p>
          </form>

          <aside className="h-fit space-y-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm lg:sticky lg:top-8">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-400">Resumo</p>
            <div className="flex items-end justify-between border-b border-zinc-100 pb-4">
              <div>
                <p className="text-base font-extrabold capitalize">Plano {plano}</p>
                <p className="text-xs text-zinc-500">{plano === "anual" ? "Cobrança única por 12 meses" : "Renovação mensal"}</p>
              </div>
              <p className="text-2xl font-extrabold">{brl(valor)}</p>
            </div>
            <ul className="space-y-2.5 text-sm text-zinc-700">
              {["Catálogo com ligas e escudos prontos", "Importação de produtos (Yupoo e CSV)", "Pagamento online na loja (Pix e cartão)", "Aviso de cada venda no seu celular", "Painel simples, sem código"].map((t) => (
                <li key={t} className="flex gap-2.5"><span className="font-bold text-[#0A5CFF]">✓</span>{t}</li>
              ))}
            </ul>
            <div className="rounded-xl bg-zinc-50 p-3 text-xs text-zinc-500">
              <b className="text-zinc-700">Como funciona o pagamento:</b> depois de criar a conta, você paga por Pix e envia o comprovante. Assim que confirmarmos, sua loja é liberada.
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
