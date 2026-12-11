"use client";
import { useMsg } from "../Aviso";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { slugify, soDigitos } from "@/lib/format";
import { EscolhaModo, lerModoVenda, salvaModoVenda, salvaMostrarWhats, type Modo } from "../ModoVenda";
import { publicaAgora } from "@/lib/revalida";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";


export default function Configuracoes() {
  const { loja, email, db, recarrega } = useLoja();
  const [modoVenda, setModoVenda] = useState<Modo | null>(null);
  useEffect(() => { lerModoVenda(db, loja.id).then(setModoVenda); }, [db, loja.id]);
  async function mudaModo(m: Modo) {
    setModoVenda(m);
    await salvaModoVenda(db, loja.id, m);
    publicaAgora();
  }
  const [mostrarZap, setMostrarZap] = useState<boolean | null>(null);
  useEffect(() => {
    db.from("lojas").select("vitrine").eq("id", loja.id).maybeSingle().then(({ data }: { data: { vitrine?: { mostrarWhats?: unknown } | null } | null }) => setMostrarZap(data?.vitrine?.mostrarWhats !== false));
  }, [db, loja.id]);
  async function mudaZap(v: boolean) {
    setMostrarZap(v);
    await salvaMostrarWhats(db, loja.id, v);
    publicaAgora();
  }
  const router = useRouter();
  const [msg, setMsg] = useMsg();
  const [nome, setNome] = useState(loja.nome);
  const [slug, setSlug] = useState(loja.slug);
  const [whats, setWhats] = useState(loja.whatsapp ?? "");
  const [mp, setMp] = useState<boolean | null>(null);
  const [mpOcupado, setMpOcupado] = useState(false);
  const [ip, setIp] = useState<string | null>(null); // InfiniteTag conectada (provedor ativo)
  const [ipTag, setIpTag] = useState("");
  const [ipOcupado, setIpOcupado] = useState(false);

  useEffect(() => {
    db.from("lojas").select("pagamentos_ativo,pagamento_provedor,infinitepay_handle").eq("id", loja.id).maybeSingle().then(({ data }: { data: { pagamentos_ativo?: boolean; pagamento_provedor?: string; infinitepay_handle?: string | null } | null }) => {
      const infinite = data?.pagamento_provedor === "infinitepay" && !!data?.infinitepay_handle;
      setMp(Boolean(data?.pagamentos_ativo) && !infinite);
      setIp(infinite ? data!.infinitepay_handle! : null);
      if (data?.infinitepay_handle) setIpTag(data.infinitepay_handle);
    });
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

  async function chamaIp(rota: "conectar" | "desconectar") {
    setIpOcupado(true);
    try {
      const { data: sessao } = await db.auth.getSession();
      const r = await fetch(`/api/infinitepay/${rota}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessao.session!.access_token}` }, body: JSON.stringify({ handle: ipTag }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.erro ?? "Falha ao falar com a InfinitePay.");
      if (rota === "conectar") { setIp(d.handle); setMp(false); setMsg("InfinitePay conectada! Seus clientes já podem pagar por Pix ou cartão."); }
      else { setIp(null); setIpTag(""); setMsg("InfinitePay desconectada."); }
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Falha.");
    }
    setIpOcupado(false);
  }

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    const d = soDigitos(whats);
    if (d.length < 10) return setMsg("Informe o WhatsApp com DDD, por exemplo 21999999999.");
    const novoSlug = slugify(slug);
    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(novoSlug) || ["www", "app", "admin", "api", "painel", "mail", "dominios"].includes(novoSlug)) return setMsg("Endereço inválido. Use de 3 a 40 letras, números ou hífen.");
    const { error } = await db.from("lojas").update({ nome: nome.trim(), whatsapp: d, slug: novoSlug }).eq("id", loja.id);
    setSlug(novoSlug);
    setMsg(error ? (error.code === "23505" ? "Esse endereço já está em uso. Escolha outro." : error.message) : "Salvo.");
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
          Endereço da loja
          <div className="mt-1 flex items-center rounded-xl border border-zinc-300 bg-white">
            <input className="min-w-0 flex-1 rounded-xl bg-transparent px-3 py-2 outline-none" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} required />
            <span className="pr-3 text-zinc-400">.catalogol.com</span>
          </div>
          <span className="mt-1 block text-xs text-zinc-500">Se mudar, o link antigo da loja deixa de funcionar. Atualize onde você já divulgou.</span>
        </label>
        <div className="flex items-center gap-3">
          <button className={btnPreto}>Salvar</button>
          {msg && <span className="text-sm text-zinc-600">{msg}</span>}
        </div>
        <p className="text-xs text-zinc-500">Logo, cores, banners e avisos ficam em <Link href="/painel/aparencia" className="underline">Layout da Loja</Link>.</p>
      </form>

      <section className={`${card} space-y-3 text-sm`}>
        <div>
          <h2 className="font-semibold">Como você vende</h2>
          <p className="mt-1 text-zinc-500">Define como o cliente fecha o pedido na sua loja.</p>
        </div>
        {modoVenda && <EscolhaModo valor={modoVenda} onChange={mudaModo} />}
        {mostrarZap !== null && (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-200 p-4">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={mostrarZap} onChange={(e) => mudaZap(e.target.checked)} />
            <span>
              <b>Mostrar o meu WhatsApp no site</b>
              <span className="mt-1 block text-zinc-500">Desmarcando, o WhatsApp some de toda a loja: botão flutuante, rodapé, páginas de pedido e textos. O cliente só compra pagando online por Pix ou cartão, então conecte o Mercado Pago ou a InfinitePay abaixo antes de desligar.</span>
              {!mostrarZap && !mp && !ip && <span className="mt-2 block font-semibold text-red-600">Atenção: sem pagamento online conectado, ninguém consegue finalizar um pedido.</span>}
            </span>
          </label>
        )}
      </section>

      <section className={`${card} space-y-4 text-sm`}>
        <div>
          <h2 className="font-semibold">Receber pagamentos</h2>
          <p className="mt-1 text-zinc-500">O cliente paga por Pix ou cartão direto na sua loja. O dinheiro cai na sua conta e o pedido é marcado como <b>Pago</b> sozinho. A loja usa <b>um provedor por vez</b>.</p>
        </div>

        <div className="space-y-2 rounded-xl border border-zinc-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Mercado Pago</h3>
            {mp !== null && <Selo cor={mp ? "verde" : "cinza"}>{mp ? "Conectado" : "Desconectado"}</Selo>}
          </div>
          <p className="text-xs text-zinc-500">Pix e cartão de crédito. Basta entrar na sua conta do Mercado Pago.</p>
          {mp ? (
          <button type="button" disabled={mpOcupado} onClick={() => confirm("Desconectar o Mercado Pago? Os clientes deixam de ver o botão de pagar agora.") && chamaMp("desconectar")} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50">Desconectar</button>
          ) : (
          <button type="button" disabled={mpOcupado || mp === null} onClick={() => chamaMp("conectar")} className={btnPreto}>{mpOcupado ? "Abrindo..." : "Conectar Mercado Pago"}</button>
          )}
        </div>

        <div className="space-y-2 rounded-xl border border-zinc-200 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">InfinitePay</h3>
            <Selo cor={ip ? "verde" : "cinza"}>{ip ? `Conectado · $${ip}` : "Desconectado"}</Selo>
          </div>
          <p className="text-xs text-zinc-500">Pix e cartão em até 12x. Ao conectar, ela passa a ser usada no lugar do Mercado Pago.</p>
          <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-500">
            <li>No app da InfinitePay, abra <b>Checkout</b> e ligue <b>Habilitar checkout integrado</b> (sem isso não funciona).</li>
            <li>Digite abaixo só o nome da sua InfiniteTag (o que vem depois do $). Se colar um link, a gente acha o nome sozinho.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <input value={ipTag} onChange={(e) => setIpTag(e.target.value)} placeholder="sualoja" className={`${campo} max-w-xs`} />
            <button type="button" disabled={ipOcupado || !ipTag.trim()} onClick={() => chamaIp("conectar")} className={btnPreto}>{ipOcupado ? "Conferindo..." : ip ? "Atualizar" : "Conectar InfinitePay"}</button>
            {ip && <button type="button" disabled={ipOcupado} onClick={() => confirm("Desconectar a InfinitePay? Os clientes deixam de ver o botão de pagar agora.") && chamaIp("desconectar")} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50">Desconectar</button>}
          </div>
        </div>
      </section>

      <section className={`${card} space-y-4 text-sm`}>
        <h2 className="font-semibold">Plano e conta</h2>
        <div className="space-y-1">
          <p>Plano {loja.plano} {loja.ativa ? <Selo cor="verde">Ativo</Selo> : <Selo cor="vermelho">Desativado</Selo>}</p>
          {vence && <p className="text-zinc-600">Pago até {vence.toLocaleDateString("pt-BR")}{dias != null && dias >= 0 ? ` (${dias} dia(s) restantes)` : " (vencido)"}</p>}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
          <p className="text-zinc-600">Login: {email}</p>
          <button className="rounded-lg border border-zinc-300 px-3 py-1.5 font-semibold" onClick={async () => { await db.auth.signOut(); router.replace("/entrar"); }}>Sair</button>
        </div>
        <p className="border-t border-zinc-100 pt-3 text-xs text-zinc-500">Para trocar e-mail, senha ou ligar e desligar avisos, use <Link href="/painel/conta" className="underline">Dados da conta</Link>.</p>
      </section>
    </div>
  );
}
