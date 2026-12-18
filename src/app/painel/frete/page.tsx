"use client";
import { useCallback, useEffect, useState } from "react";
import { useMsg } from "../Aviso";
import { useLoja } from "../LojaContext";
import { btnPreto, campo, card, Selo, Titulo } from "../ui";
import FreteFixo from "./FreteFixo";
import { PROVEDORES, servicosDe, type Provedor } from "@/lib/frete-servicos";

type CfgFrete = { cep_origem: string; peso_g: string; altura_cm: string; largura_cm: string; comprimento_cm: string; servicos: string[]; provedor: Provedor; gratis_acima: string; prazo_extra: string; token: string };
const FRETE0: CfgFrete = { cep_origem: "", peso_g: "300", altura_cm: "4", largura_cm: "25", comprimento_cm: "30", servicos: servicosDe("superfrete").map((x) => x.id), provedor: "superfrete", gratis_acima: "", prazo_extra: "0", token: "" };

function Frete() {
  const { db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [c, setC] = useState<CfgFrete>(FRETE0);
  const [temToken, setTemToken] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [carregou, setCarregou] = useState(false);
  const [escolha, setEscolha] = useState<Provedor | null>(null);
  const [salvoCom, setSalvoCom] = useState<Provedor | null>(null);

  const bearer = useCallback(async () => `Bearer ${(await db.auth.getSession()).data.session!.access_token}`, [db]);
  useEffect(() => {
    (async () => {
      const r = await fetch("/api/frete/config", { headers: { Authorization: await bearer() } });
      const d = await r.json().catch(() => ({}));
      if (d.config) {
        setTemToken(!!d.config.tem_token);
        if (d.config.tem_token) { setEscolha(d.config.provedor ?? "superfrete"); setSalvoCom(d.config.provedor ?? "superfrete"); }
        setC({ cep_origem: d.config.cep_origem ?? "", peso_g: String(d.config.peso_g), altura_cm: String(d.config.altura_cm), largura_cm: String(d.config.largura_cm), comprimento_cm: String(d.config.comprimento_cm), servicos: d.config.servicos ?? [], provedor: d.config.provedor ?? "superfrete", gratis_acima: d.config.gratis_acima != null ? String(d.config.gratis_acima) : "", prazo_extra: String(d.config.prazo_extra ?? 0), token: "" });
      }
      setCarregou(true);
    })();
  }, [bearer]);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    setMsg(`Testando a conexão com o ${PROVEDORES[c.provedor].nome}...`);
    const r = await fetch("/api/frete/config", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify(c) });
    const d = await r.json().catch(() => ({}));
    setOcupado(false);
    if (!r.ok) return setMsg(d.erro ?? "Não consegui salvar o frete.");
    setTemToken(true);
    setSalvoCom(c.provedor);
    setC((x) => ({ ...x, token: "" }));
    setMsg("Frete conectado! Seus clientes já veem as opções de entrega no carrinho.");
  }
  async function remove() {
    if (!confirm("Desligar o cálculo de frete? O carrinho volta a deixar o frete para combinar no WhatsApp.")) return;
    setOcupado(true);
    await fetch("/api/frete/config", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify({ remover: true }) });
    setOcupado(false);
    setTemToken(false);
    setEscolha(null);
    setSalvoCom(null);
    setC(FRETE0);
    setMsg("Frete desligado.");
  }
  function escolhe(p: Provedor) {
    setEscolha(p);
    // Servidor trocado: começa com todas as transportadoras da plataforma marcadas e token vazio.
    if (p !== c.provedor || !temToken) setC((x) => ({ ...x, provedor: p, servicos: servicosDe(p).map((y) => y.id), token: "" }));
  }
  const num = (k: keyof CfgFrete, rotulo: string, ph?: string) => (
    <label className="block text-sm">{rotulo}
      <input className={`${campo} mt-1`} inputMode="decimal" value={c[k] as string} onChange={(e) => setC({ ...c, [k]: e.target.value })} placeholder={ph} />
    </label>
  );

  if (!carregou) return null;

  if (!escolha) {
    return (
      <section className={`${card} space-y-4 text-sm`}>
        <div>
          <h2 className="font-semibold">Escolha como você quer calcular o frete</h2>
          <p className="mt-1 text-zinc-500">Enquanto nenhuma estiver conectada, o carrinho deixa o frete para combinar no WhatsApp. Conecte uma conta grátis e seus clientes veem preço e prazo na hora.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(PROVEDORES) as Provedor[]).map((p) => (
            <button key={p} type="button" onClick={() => escolhe(p)} className="rounded-2xl border-2 border-zinc-200 p-4 text-left transition hover:border-[#0a5cff] hover:shadow-md">
              <p className="text-base font-extrabold">{PROVEDORES[p].nome}</p>
              <p className="mt-1 text-zinc-500">{PROVEDORES[p].resumo}</p>
              <p className="mt-3 text-xs font-semibold text-[#0a5cff]">Conectar →</p>
            </button>
          ))}
        </div>
      </section>
    );
  }

  const P = PROVEDORES[escolha];
  const servicos = servicosDe(escolha);
  const conectado = temToken && salvoCom === escolha;

  return (
    <form onSubmit={salva} className={`${card} space-y-4 text-sm`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">Frete ({P.nome})</h2>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setEscolha(null)} className="text-xs font-semibold text-[#0a5cff] hover:underline">Trocar plataforma</button>
          <Selo cor={conectado ? "verde" : "cinza"}>{conectado ? "Conectado" : "Desconectado"}</Selo>
        </div>
      </div>
      <p className="text-zinc-500">Seus clientes veem {escolha === "melhorenvio" ? "as opções dos Correios, Jadlog, Loggi e J&T" : "PAC, SEDEX, Jadlog, Loggi e J&T"} no carrinho, com preço e prazo na hora. O frete entra no total do pedido e no pagamento. Você paga as etiquetas direto na sua conta do {P.nome}.</p>
      {escolha === "melhorenvio" ? (
        <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-500">
          <li>Crie sua conta grátis em <a href={P.site} target="_blank" rel="noopener noreferrer" className="underline">melhorenvio.com.br</a>.</li>
          <li>No painel deles, vá em <b>Integrações → Área Dev → Tokens → Novo token</b> e marque a permissão <b>Cálculo de fretes (shipping-calculate)</b>.</li>
          <li>Cole o token abaixo e preencha o CEP de onde você envia.</li>
        </ol>
      ) : (
        <ol className="list-decimal space-y-1 pl-5 text-xs text-zinc-500">
          <li>Crie sua conta grátis em <a href={P.site} target="_blank" rel="noopener noreferrer" className="underline">superfrete.com</a>.</li>
          <li>No painel deles, vá em <b>Integrações → Nova integração</b>, escolha <b>API</b> e clique em <b>Gerar token</b>.</li>
          <li>Cole o token abaixo e preencha o CEP de onde você envia.</li>
        </ol>
      )}
      <label className="block">Token do {P.nome}
        <input type="password" autoComplete="off" className={`${campo} mt-1`} value={c.token} onChange={(e) => setC({ ...c, token: e.target.value })} placeholder={conectado ? "Token salvo. Cole outro só se quiser trocar." : "Cole aqui o token"} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {num("cep_origem", "CEP de origem (de onde você envia)", "00000-000")}
        {num("gratis_acima", "Frete grátis acima de R$ (opcional)", "300,00")}
      </div>
      <div>
        <p className="mb-1">Transportadoras que você oferece</p>
        <div className="flex flex-wrap gap-2">
          {servicos.map((sv) => {
            const on = c.servicos.includes(sv.id);
            return (
              <label key={sv.id} className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 ${on ? "border-zinc-900 bg-zinc-50" : "border-zinc-300"}`}>
                <input type="checkbox" checked={on} onChange={() => setC({ ...c, servicos: on ? c.servicos.filter((x) => x !== sv.id) : [...c.servicos, sv.id] })} />
                {sv.nome}
              </label>
            );
          })}
        </div>
        <p className="mt-1 text-xs text-zinc-500">J&amp;T e Loggi só aparecem quando a sua conta no {P.nome} está liberada para elas.</p>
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
        <button disabled={ocupado} className={btnPreto}>{ocupado ? "Testando..." : conectado ? "Salvar frete" : `Conectar ${P.nome}`}</button>
        {temToken && <button type="button" disabled={ocupado} onClick={remove} className="rounded-xl border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 shadow-sm transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-50">Desligar frete</button>}
        {msg && <span className="text-sm text-zinc-600">{msg}</span>}
      </div>
    </form>
  );
}

type Rem = { rem_nome: string; rem_telefone: string; rem_email: string; rem_rua: string; rem_numero: string; rem_complemento: string; rem_bairro: string; rem_cidade: string; rem_uf: string };
const REM0: Rem = { rem_nome: "", rem_telefone: "", rem_email: "", rem_rua: "", rem_numero: "", rem_complemento: "", rem_bairro: "", rem_cidade: "", rem_uf: "" };

/** Quem envia: esses dados saem impressos na etiqueta de envio. */
function Remetente() {
  const { db } = useLoja();
  const [msg, setMsg] = useMsg();
  const [r, setR] = useState<Rem>(REM0);
  const [pronto, setPronto] = useState<"carregando" | "sem-frete" | "ok">("carregando");
  const [temDoc, setTemDoc] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const bearer = useCallback(async () => `Bearer ${(await db.auth.getSession()).data.session!.access_token}`, [db]);

  useEffect(() => {
    (async () => {
      const resp = await fetch("/api/frete/remetente", { headers: { Authorization: await bearer() } });
      const d = await resp.json().catch(() => ({}));
      if (!d.remetente) return setPronto("sem-frete");
      const x = d.remetente as Rem & { cep: string; tem_documento: boolean; nome_loja: string; whatsapp: string };
      const base: Rem = { ...REM0, ...x };
      if (!base.rem_nome) base.rem_nome = x.nome_loja ?? "";
      if (!base.rem_telefone) base.rem_telefone = (x.whatsapp ?? "").replace(/^55/, "");
      const cep = (x.cep ?? "").replace(/\D/g, "");
      if (!base.rem_rua && cep.length === 8) {
        try {
          const v = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
          if (!v.erro) Object.assign(base, { rem_rua: v.logradouro ?? "", rem_bairro: v.bairro ?? "", rem_cidade: v.localidade ?? "", rem_uf: v.uf ?? "" });
        } catch { /* sem internet para o ViaCEP: o lojista preenche */ }
      }
      setR(base);
      setTemDoc(!!x.tem_documento);
      setPronto("ok");
    })();
  }, [bearer]);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true);
    const resp = await fetch("/api/frete/remetente", { method: "POST", headers: { "Content-Type": "application/json", Authorization: await bearer() }, body: JSON.stringify(r) });
    const d = await resp.json().catch(() => ({}));
    setOcupado(false);
    setMsg(resp.ok ? "Dados do remetente salvos." : (d.erro ?? "Não consegui salvar."));
  }
  const f = (k: keyof Rem, rotulo: string, extra = "") => (
    <label className={`block text-sm ${extra}`}>{rotulo}
      <input className={`${campo} mt-1`} value={r[k]} onChange={(e) => setR({ ...r, [k]: e.target.value })} />
    </label>
  );

  if (pronto !== "ok") return null;
  return (
    <form onSubmit={salva} className={`${card} space-y-4 text-sm`}>
      <div>
        <h2 className="font-semibold">Dados do remetente (etiqueta de envio)</h2>
        <p className="mt-1 text-zinc-500">Esses dados saem impressos na etiqueta que você gera pelo pedido. O CEP é o de origem que você já informou acima.{temDoc ? " O CPF/CNPJ vem do seu cadastro." : " Seu cadastro está sem CPF/CNPJ: fale com o suporte para incluir, ele é obrigatório na etiqueta."}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {f("rem_nome", "Nome de quem envia (pessoa ou loja)")}
        {f("rem_telefone", "Telefone com DDD")}
        {f("rem_email", "E-mail")}
      </div>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr_2fr]">
        {f("rem_rua", "Rua")}
        {f("rem_numero", "Número")}
        {f("rem_complemento", "Complemento (opcional)")}
      </div>
      <div className="grid gap-4 sm:grid-cols-[2fr_2fr_1fr]">
        {f("rem_bairro", "Bairro")}
        {f("rem_cidade", "Cidade")}
        {f("rem_uf", "UF")}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={ocupado} className={btnPreto}>{ocupado ? "Salvando..." : "Salvar remetente"}</button>
        {msg && <span className="text-sm text-zinc-600">{msg}</span>}
      </div>
    </form>
  );
}

export default function PaginaFrete() {
  return (
    <div className="max-w-3xl space-y-5">
      <Titulo sub="Defina um frete fixo (Brasil todo ou por região) e/ou calcule PAC, SEDEX, Jadlog, Loggi e J&T direto no carrinho.">Frete</Titulo>
      <FreteFixo />
      <Frete />
      <Remetente />
    </div>
  );
}
