"use client";
import { useEffect, useState } from "react";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Titulo } from "../ui";

type Notif = { pedido: boolean; suporte: boolean };
const PADRAO: Notif = { pedido: true, suporte: true };

function Interruptor({ ligado, onChange }: { ligado: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={ligado} onClick={() => onChange(!ligado)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${ligado ? "bg-[#0A5CFF]" : "bg-zinc-300"}`}>
      <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${ligado ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

export default function Conta() {
  const { loja, email, db } = useLoja();
  const [novoEmail, setNovoEmail] = useState("");
  const [msgEmail, setMsgEmail] = useState("");
  const [msgSenha, setMsgSenha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [notif, setNotif] = useState<Notif>(PADRAO);

  useEffect(() => {
    db.from("lojas").select("notificacoes").eq("id", loja.id).maybeSingle().then(({ data }: { data: { notificacoes?: unknown } | null }) => {
      const n = (data?.notificacoes ?? {}) as Partial<Notif>;
      setNotif({ pedido: n.pedido !== false, suporte: n.suporte !== false });
    });
  }, [db, loja.id]);

  async function trocaEmail(e: React.FormEvent) {
    e.preventDefault();
    const v = novoEmail.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(v)) return setMsgEmail("Digite um e-mail válido.");
    if (v === email.toLowerCase()) return setMsgEmail("Esse já é o seu e-mail.");
    setOcupado(true); setMsgEmail("");
    const { error } = await db.auth.updateUser({ email: v });
    setOcupado(false);
    setMsgEmail(error ? (/already|registered/i.test(error.message) ? "Esse e-mail já tem conta." : error.message) : "Enviamos um link de confirmação para o novo e-mail. O login só muda depois de você confirmar.");
    if (!error) setNovoEmail("");
  }

  async function trocaSenha(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const atual = String(f.get("atual")), nova = String(f.get("nova")), repete = String(f.get("repete"));
    if (nova.length < 8) return setMsgSenha("A nova senha precisa ter pelo menos 8 caracteres.");
    if (nova !== repete) return setMsgSenha("A nova senha e a repetição não são iguais.");
    if (nova === atual) return setMsgSenha("Escolha uma senha diferente da atual.");
    setOcupado(true); setMsgSenha("");
    const { error: e1 } = await db.auth.signInWithPassword({ email, password: atual });
    if (e1) { setOcupado(false); return setMsgSenha("A senha atual está incorreta."); }
    const { error } = await db.auth.updateUser({ password: nova, data: { trocar_senha: false } });
    setOcupado(false);
    if (error) return setMsgSenha(error.message);
    form.reset();
    setMsgSenha("Senha alterada com sucesso.");
  }

  async function mudaNotif(k: keyof Notif, v: boolean) {
    const novo = { ...notif, [k]: v };
    setNotif(novo);
    await db.from("lojas").update({ notificacoes: novo }).eq("id", loja.id);
  }

  const ok = (m: string) => /sucesso|Enviamos/.test(m);
  return (
    <div className="max-w-2xl space-y-5">
      <Titulo sub="E-mail de login, senha e avisos.">Dados da conta</Titulo>

      <section className={`${card} space-y-3 text-sm`}>
        <h2 className="font-semibold">E-mail de login</h2>
        <p className="text-zinc-600">Atual: <b>{email}</b></p>
        <form onSubmit={trocaEmail} className="space-y-2">
          <input className={campo} type="email" required placeholder="Novo e-mail" value={novoEmail} onChange={(e) => setNovoEmail(e.target.value)} autoComplete="email" />
          <button className={btnPreto} disabled={ocupado}>Alterar e-mail</button>
          {msgEmail && <p className={`text-sm ${ok(msgEmail) ? "text-emerald-700" : "text-red-600"}`}>{msgEmail}</p>}
        </form>
      </section>

      <section className={`${card} space-y-3 text-sm`}>
        <h2 className="font-semibold">Alterar senha</h2>
        <form onSubmit={trocaSenha} className="space-y-2">
          <input name="atual" type="password" required autoComplete="current-password" placeholder="Senha atual" className={campo} />
          <input name="nova" type="password" required minLength={8} autoComplete="new-password" placeholder="Nova senha (mínimo 8 caracteres)" className={campo} />
          <input name="repete" type="password" required minLength={8} autoComplete="new-password" placeholder="Repita a nova senha" className={campo} />
          <button className={btnPreto} disabled={ocupado}>Salvar nova senha</button>
          {msgSenha && <p className={`text-sm ${ok(msgSenha) ? "text-emerald-700" : "text-red-600"}`}>{msgSenha}</p>}
        </form>
      </section>

      <section id="notificacoes" className={`${card} scroll-mt-24 space-y-4 text-sm`}>
        <div>
          <h2 className="font-semibold">Notificações por e-mail</h2>
          <p className="mt-1 text-zinc-500">Os avisos chegam em {email}.</p>
        </div>
        {([["pedido", "Novo pedido", "Receber um e-mail sempre que a loja receber um pedido."], ["suporte", "Respostas do suporte", "Receber um e-mail quando a equipe responder um chamado seu."]] as const).map(([k, t, d]) => (
          <div key={k} className="flex items-center justify-between gap-4 border-t border-zinc-100 pt-4 first:border-0 first:pt-0">
            <div><p className="font-semibold">{t}</p><p className="text-zinc-500">{d}</p></div>
            <Interruptor ligado={notif[k]} onChange={(v) => mudaNotif(k, v)} />
          </div>
        ))}
      </section>
    </div>
  );
}
