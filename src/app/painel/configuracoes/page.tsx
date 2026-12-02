"use client";
import { useMsg } from "../Aviso";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { soDigitos } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";

export default function Configuracoes() {
  const { loja, email, db, recarrega } = useLoja();
  const router = useRouter();
  const [msg, setMsg] = useMsg();
  const [nome, setNome] = useState(loja.nome);
  const [whats, setWhats] = useState(loja.whatsapp ?? "");

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    const d = soDigitos(whats);
    if (d.length < 10) return setMsg("Informe o WhatsApp com DDD, por exemplo 21999999999.");
    const { error } = await db.from("lojas").update({ nome: nome.trim(), whatsapp: d }).eq("id", loja.id);
    setMsg(error ? error.message : "Salvo.");
    recarrega();
  }

  const vence = loja.pago_ate ? new Date(loja.pago_ate + "T12:00:00") : null;
  const dias = vence ? Math.ceil((vence.getTime() - Date.now()) / 864e5) : null;

  return (
    <div className="max-w-2xl space-y-5">
      <Titulo>Configurações</Titulo>

      <form onSubmit={salva} className={`${card} space-y-3`}>
        <h2 className="font-semibold">Dados da loja</h2>
        <label className="block text-sm">
          Nome da loja
          <input className={`${campo} mt-1`} value={nome} onChange={(e) => setNome(e.target.value)} required />
        </label>
        <label className="block text-sm">
          WhatsApp que recebe os pedidos
          <input className={`${campo} mt-1`} value={whats} onChange={(e) => setWhats(e.target.value)} placeholder="21999999999" inputMode="tel" />
        </label>
        <label className="block text-sm">
          Endereço do catálogo
          <input className={`${campo} mt-1 bg-zinc-100 text-zinc-500`} value={`catalogol.vercel.app/catalogo/${loja.slug}`} readOnly />
        </label>
        <div className="flex items-center gap-3">
          <button className={btnPreto}>Salvar</button>
          {msg && <span className="text-sm text-zinc-600">{msg}</span>}
        </div>
        <p className="text-xs text-zinc-500">Logo, cores, banners e avisos ficam em <Link href="/painel/aparencia" className="underline">Aparência</Link>.</p>
      </form>

      <section className={`${card} space-y-2 text-sm`}>
        <h2 className="font-semibold">Plano</h2>
        <p>Plano {loja.plano} {loja.ativa ? <Selo cor="verde">Ativo</Selo> : <Selo cor="vermelho">Desativado</Selo>}</p>
        {vence && <p className="text-zinc-600">Pago até {vence.toLocaleDateString("pt-BR")}{dias != null && dias >= 0 ? ` (${dias} dia(s) restantes)` : " (vencido)"}</p>}
      </section>

      <section className={`${card} space-y-2 text-sm`}>
        <h2 className="font-semibold">Conta</h2>
        <p className="text-zinc-600">Login: {email}</p>
        <button className="rounded-lg border border-zinc-300 px-3 py-1.5 font-semibold" onClick={async () => { await db.auth.signOut(); router.replace("/entrar"); }}>Sair</button>
      </section>
    </div>
  );
}
