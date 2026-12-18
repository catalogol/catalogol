"use client";
import { useCallback, useEffect, useState } from "react";
import { btn, campo, card } from "../../painel/ui";
import { useMsg } from "../../painel/Aviso";
import type { supabaseBrowser } from "@/lib/supabase/browser";

type Db = ReturnType<typeof supabaseBrowser>;
type At = { user_id: string; nome: string; ativo: boolean; email: string };

/** Gestão da equipe de atendimento (só o admin vê): cadastrar atendente, nova senha, ativar/desativar. */
export default function Atendentes({ db, aoFechar }: { db: Db; aoFechar: () => void }) {
  const [lista, setLista] = useState<At[]>([]);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [acesso, setAcesso] = useState<{ nome: string; email: string; senha: string } | null>(null);
  const [, setMsg] = useMsg();

  const chama = useCallback(async (corpo: Record<string, unknown>) => {
    const { data: s } = await db.auth.getSession();
    const r = await fetch("/api/admin/atendentes", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${s.session?.access_token}` }, body: JSON.stringify(corpo) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.erro ?? "Algo deu errado.");
    return d;
  }, [db]);
  const carrega = useCallback(async () => {
    try { setLista((await chama({ acao: "listar" })).atendentes); } catch (e) { setMsg(e instanceof Error ? e.message : "Erro ao carregar."); }
  }, [chama, setMsg]);
  useEffect(() => { Promise.resolve().then(carrega); }, [carrega]);

  async function cria(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    try {
      const d = await chama({ acao: "criar", nome, email });
      setAcesso({ nome: d.nome, email: d.email, senha: d.senha });
      setNome(""); setEmail("");
      carrega();
    } catch (err) { setMsg(err instanceof Error ? err.message : "Erro ao cadastrar."); }
    setOcupado(false);
  }
  async function novaSenha(a: At) {
    if (!confirm(`Gerar uma nova senha para ${a.nome}? A senha atual deixa de funcionar.`)) return;
    try { const d = await chama({ acao: "senha", user_id: a.user_id }); setAcesso({ nome: a.nome, email: d.email, senha: d.senha }); } catch (err) { setMsg(err instanceof Error ? err.message : "Erro."); }
  }
  async function alterna(a: At) {
    try { await chama({ acao: "ativo", user_id: a.user_id, ativo: !a.ativo }); setMsg(a.ativo ? "Atendente desativado." : "Atendente reativado."); carrega(); } catch (err) { setMsg(err instanceof Error ? err.message : "Erro."); }
  }
  const mensagem = (x: { nome: string; email: string; senha: string }) =>
    `Oi, ${x.nome}! Seu acesso ao suporte da Catalogol:\n\nEntre em: https://catalogol.com/entrar\nE-mail: ${x.email}\nSenha provisória: ${x.senha}\n\nDepois de entrar você cai direto na caixa de entrada do suporte. Troque a senha quando puder.`;

  return (
    <div className={`${card} mx-auto my-4 max-w-2xl`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div><h2 className="text-lg font-extrabold">Atendentes</h2><p className="text-xs text-zinc-500">Quem pode responder o suporte. Atendentes só enxergam a caixa de entrada, sem acesso a lojas ou parceiros.</p></div>
        <button className={btn} onClick={aoFechar}>Fechar</button>
      </div>
      <form onSubmit={cria} className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
        <input className={campo} placeholder="Nome (aparece nas respostas)" value={nome} onChange={(e) => setNome(e.target.value)} required />
        <input className={campo} type="email" placeholder="E-mail de acesso" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <button disabled={ocupado} className="p-btn-primario rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50">{ocupado ? "Criando…" : "+ Novo atendente"}</button>
      </form>
      {acesso && (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
          <p className="mb-1 font-bold text-emerald-900">Acesso de {acesso.nome} (a senha só aparece agora):</p>
          <pre className="whitespace-pre-wrap rounded-lg bg-white p-2.5 text-xs text-zinc-700">{mensagem(acesso)}</pre>
          <div className="mt-2 flex gap-2"><button onClick={() => navigator.clipboard?.writeText(mensagem(acesso)).then(() => setMsg("Mensagem copiada!"))} className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Copiar mensagem</button><button onClick={() => setAcesso(null)} className={btn + " !px-3 !py-1.5 !text-xs"}>Fechar</button></div>
        </div>
      )}
      <ul className="mt-4 divide-y divide-zinc-100">
        {lista.length === 0 && <li className="py-3 text-center text-sm text-zinc-500">Nenhum atendente cadastrado ainda. Por enquanto só você responde.</li>}
        {lista.map((a) => (
          <li key={a.user_id} className="flex flex-wrap items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{a.nome} {!a.ativo && <span className="ml-1 rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-bold text-zinc-600">Desativado</span>}</p><p className="truncate text-xs text-zinc-500">{a.email}</p></div>
            <button className={btn + " !px-3 !py-1.5 !text-xs"} onClick={() => novaSenha(a)}>Nova senha</button>
            <button className={btn + " !px-3 !py-1.5 !text-xs"} onClick={() => alterna(a)}>{a.ativo ? "Desativar" : "Reativar"}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
