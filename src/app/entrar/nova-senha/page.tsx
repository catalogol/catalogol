"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/browser";

/** Destino do link "Esqueci minha senha": o Supabase abre a sessão de recuperação e aqui o lojista escolhe a nova senha. */
export default function NovaSenha() {
  const router = useRouter();
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [ok, setOk] = useState(false);
  const [carregando, setCarregando] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setCarregando(true);
    setMsg("");
    const db = supabaseBrowser();
    const { data } = await db.auth.getSession();
    if (!data.session) { setMsg("Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”."); setCarregando(false); return; }
    const { error } = await db.auth.updateUser({ password: senha });
    if (error) setMsg(/same|different/i.test(error.message) ? "Escolha uma senha diferente da anterior." : error.message);
    else { setOk(true); setTimeout(() => router.push("/painel"), 1500); }
    setCarregando(false);
  }

  return (
    <main className="fixed inset-0 grid h-dvh place-items-center overflow-y-auto bg-white px-6 text-zinc-900" style={{ colorScheme: "light" }}>
      <div className="w-full max-w-[400px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/wordmark-claro.png" alt="Catalogol" className="mx-auto mb-8 h-8 w-auto" />
        <h1 className="text-center text-[26px] font-extrabold tracking-tight">Crie sua nova senha</h1>
        <p className="mb-7 mt-1.5 text-center text-[15px] text-zinc-500">Escolha uma senha com pelo menos 6 caracteres.</p>
        {ok ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm font-semibold text-emerald-800">Senha alterada! Entrando no painel…</p> : (
          <form onSubmit={salvar} className="space-y-4">
            <input type="password" required minLength={6} autoComplete="new-password" autoFocus placeholder="Nova senha" value={senha} onChange={(e) => setSenha(e.target.value)} className="w-full rounded-xl border border-zinc-200 px-4 py-3.5 text-[15px] outline-none focus:border-[#0A5CFF] focus:ring-4 focus:ring-[#0A5CFF]/10" />
            {msg && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{msg}</p>}
            <button disabled={carregando} className="w-full rounded-xl bg-[#0A5CFF] py-3.5 text-[15px] font-bold text-white transition hover:bg-[#0846c9] disabled:opacity-60">{carregando ? "Aguarde..." : "Salvar nova senha"}</button>
          </form>
        )}
      </div>
    </main>
  );
}
