"use client";
import { useMsg } from "../Aviso";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { soDigitos } from "@/lib/format";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";
import { SERVICOS_FRETE } from "@/lib/frete-servicos";


type CfgFrete = { cep_origem: string; peso_g: string; altura_cm: string; largura_cm: string; comprimento_cm: string; servicos: string[]; gratis_acima: string; prazo_extra: string; token: string };
const FRETE0: CfgFrete = { cep_origem: "", peso_g: "300", altura_cm: "4", largura_cm: "25", comprimento_cm: "30", servicos: SERVICOS_FRETE.map((x) => x.id), gratis_acima: "", prazo_extra: "0", token: "" };

function Frete() {
  const { db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [c, setC] = useState<CfgFrete>(FRETE0);
  const [temToken, setTemToken] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [carregou, setCarregou] = useState(false);

  const bearer = useCallback(async () => `Bearer ${(await db.auth.getSession()).data.session!.access_token}`, [db]);
  useEffect(() => {
    (async () => {
      const r = await fetch("/api/frete/config", { headers: { Authorization: await bearer() } });
      const d = await r.json().catch(() => ({}));
      if (d.config) {
        setTemToken(!!d.config.tem_token);
        setC({ cep_origem: d.config.cep_origem ?? "", peso_g: String(d.config.peso_g), altura_cm: String(d.config.altura_cm), largura_cm: String(d.config.largura_cm), comprimento_cm: String(d.config.comprimento_cm), servicos: d.config.servicos ?? [], gratis_acima: d.config.gratis_acima != null ? String(d.config.gratis_acima) : "", prazo_extra: String(d.config.prazo_extra ?? 0), token: "" });
      }
      setCarregou(true);
    })();
  }, [bearer]);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setMsg("Testando a conexão com a SuperFrete...");
    const r = await fetch("/api/frete/config", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify(c) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui salvar o frete.");
    setTemToken(true);
    setC((x) => ({ ...x, token: "" }));
    setMsg("Frete conectado! Seus clientes já veem as opções de entrega no carrinho.");
  }
  async function remove() {
    if (!confirm("Desligar o cálculo de frete? O carrinho volta a deixar o frete para combinar no WhatsApp.")) return;
    setOcupado(true);
    await fetch("/api/frete/config", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify({ remover: true }) });
    setOcupado(false);
    setTemToken(false);
    setC(FRETE0);
    setMsg("Frete desligado.");
  }
  const num = (k: keyof CfgFrete, rotulo: string, ph?: string) => (
    <label className="block text-sm">{rotulo}
      <input className={`${campo} mt-1`} inputMode="decimal" value={c[k] as string} onChange={(e) => setC({ ...c, [k]: e.target.value })} placeholder={ph} />
    </label>
  );

  return (
    <form onSubmit={salva} className={`${card} space-y-4 text-sm`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Frete (SuperFrete)</h2>
        {carregou && <Selo cor={temToken ? "verde" : "cinza"}>{temToken ? "Conectado" : "Desconectado"}</Selo>}
      </div>
      <p className="text-zinc-500">Seus clientes veem PAC, SEDEX, Jadlog, Loggi e J&amp;T no carrinho, com preço e prazo na hora. O frete entra no total do pedido e no pagamento. Você paga as etiquetas direto na sua conta da SuperFrete.</p>
      <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-500">
        <li>Crie sua conta grátis em <a href="https://web.superfrete.com" target="_blank" rel="noopener noreferrer" className="underline">superfrete.com</a>.</li>
        <li>No painel deles, vá em <b>Integrações → Nova integração</b>, escolha <b>API</b> e clique em <b>Gerar token</b>.</li>
        <li>Cole o token abaixo e preencha o CEP de onde você envia.</li>
      </ol>
      <label className="block">Token da SuperFrete
        <input type="password" autoComplete="off" className={`${campo} mt-1`} value={c.token} onChange={(e) => setC({ ...c, token: e.target.value })} placeholder={temToken ? "Token salvo. Cole outro só se quiser trocar." : "Cole aqui o token"} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {num("cep_origem", "CEP de origem (de onde você envia)", "00000-000")}
        {num("gratis_acima", "Frete grátis acima de R$ (opcional)", "300,00")}
      </div>
      <div>
        <p className="mb-1">Transportadoras que você oferece</p>
        <div className="flex flex-wrap gap-2">
          {SERVICOS_FRETE.map((s) => {
            const on = c.servicos.includes(s.id);
            return (
              <label key={s.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${on ? "border-zinc-900 bg-zinc-50" : "border-zinc-300"}`}>
                <input type="checkbox" checked={on} onChange={() => setC({ ...c, servicos: on ? c.servicos.filter((x) => x !== s.id) : [...c.servicos, s.id] })} />
                {s.nome}
              </label>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-zinc-500">A J&amp;T só aparece em contas da SuperFrete liberadas para ela.</p>
      </div>
      <div>
        <p className="mb-1 font-medium">Embalagem de cada camisa</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {num("peso_g", "Peso (g)", "300")}
          {num("altura_cm", "Altura (cm)", "4")}
          {num("largura_cm", "Largura (cm)", "25")}
          {num("comprimento_cm", "Comprimento (cm)", "30")}
        </div>
        <p className="mt-1 text-xs text-zinc-500">Com mais de uma camisa, o sistema soma o peso e empilha na altura da caixa.</p>
      </div>
      {num("prazo_extra", "Dias extras de preparo (somados ao prazo da transportadora)", "0")}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={ocupado} className={btnPreto}>{ocupado ? "Testando..." : temToken ? "Salvar frete" : "Conectar SuperFrete"}</button>
        {temToken && <button type="button" disabled={ocupado} onClick={remove} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50">Desligar frete</button>}
        {msg && <span className="text-sm text-zinc-600">{msg}</span>}
      </div>
    </form>
  );
}

export default function Configuracoes() {
  const { loja, email, db, recarrega } = useLoja();
  const router = useRouter();
  const [msg, setMsg] = useMsg();
  const [nome, setNome] = useState(loja.nome);
  const [whats, setWhats] = useState(loja.whatsapp ?? "");
  const [mp, setMp] = useState<boolean | null>(null);
  const [mpOcupado, setMpOcupado] = useState(false);

  useEffect(() => {
    db.from("lojas").select("pagamentos_ativo").eq("id", loja.id).maybeSingle().then(({ data }: { data: { pagamentos_ativo?: boolean } | null }) => setMp(Boolean(data?.pagamentos_ativo)));
    const r = new URLSearchParams(window.location.search).get("mp");
    if (r === "ok") setMsg("Mercado Pago conectado! Seus clientes já podem pagar por Pix ou cartão.");
    if (r === "erro") setMsg(`Não consegui conectar o Mercado Pago${new URLSearchParams(window.location.search).get("motivo") ? ` (${new URLSearchParams(window.location.search).get("motivo")})` : ""}. Tente de novo.`);
  }, [db, loja.id, setMsg]);

  async function chamaMp(rota: "conectar" | "desconectar") {
    setMpOcupado(true);
    try {
      const { data: sessao } = await db.auth.getSession();
      const r = await fetch(`/api/mp/${rota}`, { method: "POST", headers: { Authorization: `Bearer ${sessao.session!.access_token}` } });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro ?? "Falha ao falar com o Mercado Pago.");
      if (rota === "conectar") return void (window.location.href = d.url);
      setMp(false);
      setMsg("Mercado Pago desconectado.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha.");
    }
    setMpOcupado(false);
  }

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
        <p className="text-xs text-zinc-500">Logo, cores, banners e avisos ficam em <Link href="/painel/aparencia" className="underline">Layout da Loja</Link>.</p>
      </form>

      <section className={`${card} space-y-3 text-sm`}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Receber pagamentos online</h2>
          {mp !== null && <Selo cor={mp ? "verde" : "cinza"}>{mp ? "Conectado" : "Desconectado"}</Selo>}
        </div>
        <p className="text-zinc-500">Conecte a sua conta do Mercado Pago e seus clientes passam a poder pagar por <b>Pix</b> ou <b>cartão de crédito</b> direto no catálogo. O dinheiro cai na sua conta do Mercado Pago, não passa pelo Catalogol, e o pedido é marcado como <b>Pago</b> automaticamente.</p>
        {mp ? (
          <button type="button" disabled={mpOcupado} onClick={() => confirm("Desconectar o Mercado Pago? Os clientes deixam de ver o botão de pagar agora.") && chamaMp("desconectar")} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50">Desconectar</button>
        ) : (
          <button type="button" disabled={mpOcupado || mp === null} onClick={() => chamaMp("conectar")} className={btnPreto}>{mpOcupado ? "Abrindo..." : "Conectar Mercado Pago"}</button>
        )}
      </section>

      <Frete />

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
