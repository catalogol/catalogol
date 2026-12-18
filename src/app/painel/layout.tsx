"use client";
import MenuConta from "./MenuConta";
import { EscolhaJaVende, EscolhaModo, EscolhaOrigem, salvaJaVende, salvaModoVenda, salvaOrigem, type Modo, type Origem } from "./ModoVenda";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { slugify, soDigitos } from "@/lib/format";
import { PedeNome } from "./PedeNome";
import { LojaCtx, type LojaPainel } from "./LojaContext";
import { AvisoProvider } from "./Aviso";
import BarraPremiacao from "./BarraPremiacao";
import RenovaPopup from "./RenovaPopup";
import { CADASTRO_POR_FOTO, SERVICOS_EXTRAS } from "@/lib/recursos";

const SUB_PRODUTOS = [
  { href: "/painel/produtos", rotulo: "Todos os produtos" },
  { href: "/painel/produtos/categorias", rotulo: "Categorias" },
  { href: "/painel/produtos/importar", rotulo: "Importar do Yupoo" },
  { href: "/painel/produtos/importar-csv", rotulo: "Importar de CSV" },
  ...(CADASTRO_POR_FOTO ? [{ href: "/painel/produtos/por-foto", rotulo: "Cadastrar por foto" }] : []),
  { href: "/painel/produtos/valores", rotulo: "Alterar valores" },
  { href: "/painel/produtos/automatico", rotulo: "Atualização automática" },
  { href: "/painel/produtos/estoque", rotulo: "Estoque" },
  { href: "/painel/produtos/medidas", rotulo: "Tamanhos e Medidas" },
];

const MENU = [
  { href: "/painel", rotulo: "Início", icone: "M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" },
  { href: "/painel/metricas", rotulo: "Métricas", icone: "M3 3v18h18M7 15l4-4 3 3 5-6" },
  { href: "/painel/pedidos", rotulo: "Pedidos", icone: "M6 2h12l2 5v14H4V7zM4 7h16M9 11h6" },
  { href: "/painel/produtos", rotulo: "Produtos", icone: "M20 7l-8-4-8 4v10l8 4 8-4zM4 7l8 4 8-4M12 11v10" },
  { href: "/painel/carrinhos", rotulo: "Carrinhos abandonados", icone: "M3 4h2l2.4 11h10.2L20 7H6M9 20a1 1 0 1 0 0-.01M17 20a1 1 0 1 0 0-.01" },
  { href: "/painel/fornecedor", rotulo: "Fornecedor", icone: "M1 3h15v13H1zM16 8h4l3 3v5h-7zM5.500 21a2.500 2.500 0 1 0 0-.01M18.500 21a2.500 2.500 0 1 0 0-.01" },
  { href: "/painel/aparencia", rotulo: "Layout da Loja", icone: "M12 3a9 9 0 1 0 0 18c1.1 0 1.5-.8 1.2-1.6-.4-1 .2-2.4 1.6-2.4H17a4 4 0 0 0 4-4c0-5-4-10-9-10zM7.5 11h.01M10 7.5h.01M14 7.5h.01" },
  { href: "/painel/frete", rotulo: "Frete", icone: "M1 6h13v10H1zM14 10h4l3 3v3h-7zM6 19a2 2 0 1 0 0-.01M18 19a2 2 0 1 0 0-.01" },
  { href: "/painel/dominio", rotulo: "Domínio próprio", icone: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.500 5.600 12 3z" },
  { href: "/painel/pixel", rotulo: "Pixel", icone: "M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100" },
  { href: "/painel/cupons", rotulo: "Cupons", icone: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01" },
  { href: "/painel/premiacoes", rotulo: "Premiações", icone: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" },
  { href: "/painel/assinatura", rotulo: "Minha assinatura", icone: "M2 6h20v12H2zM2 10h20M6 15h4" },
  { href: "/painel/indique", rotulo: "Indique e Ganhe", icone: "M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z" },
  ...(SERVICOS_EXTRAS ? [{ href: "/painel/servicos-extras", rotulo: "Serviços Extras", icone: "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17l-6.1 3.6 1.4-6.8L2.2 9.1l6.9-.8z" }] : []),
  { href: "/painel/suporte", rotulo: "Suporte", icone: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12zM8.5 11h.01M12 11h.01M15.500 11h.01" },
  { href: "/painel/configuracoes", rotulo: "Configurações", icone: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 0 0-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2 1.2l.4 2.7h4l.4-2.7a7 7 0 0 0 2-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" },
];

const hojeBr = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date());

const PRINCIPAIS = ["/painel", "/painel/metricas", "/painel/pedidos", "/painel/produtos"];

function Icone({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

export default function PainelLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const caminho = usePathname();
  const db = supabaseBrowser();
  const [estado, setEstado] = useState<"carregando" | "sem-loja" | "ok">("carregando");
  const [loja, setLoja] = useState<LojaPainel | null>(null);
  const [email, setEmail] = useState("");
  const [admin, setAdmin] = useState(false);
  const [fornInteg, setFornInteg] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [msg, setMsg] = useState("");
  const [pedeSlug, setPedeSlug] = useState(false);
  const [escolheVenda, setEscolheVenda] = useState(0);
  const [jaVende, setJaVende] = useState<string[]>([]);
  const [origem, setOrigem] = useState<Origem | null>(null);
  const [modoNovo, setModoNovo] = useState<Modo>("ambos");
  const [trocarSenha, setTrocarSenha] = useState(false);
  const [senhaMsg, setSenhaMsg] = useState("");

  const carrega = useCallback(async () => {
    const { data: sessao } = await db.auth.getSession();
    if (!sessao.session) return router.replace("/entrar");
    setEmail(sessao.session.user.email ?? "");
    // Senha provisória (conta criada pelo admin): no primeiro acesso o cliente cria a própria senha. O admin dentro do painel dele não é barrado.
    try { setTrocarSenha(sessao.session.user.user_metadata?.trocar_senha === true && !localStorage.getItem("catalogol:admin-sessao")); } catch {}
    const { data: l } = await db.from("lojas").select("id,slug,nome,logo_url,cor_principal,whatsapp,ativa,em_desenvolvimento,plano,pago_ate,banners,fornecedor_id,so_parceiro,dono_nome").eq("dono_id", sessao.session.user.id).maybeSingle();
    db.rpc("eh_admin").then((r: { data: unknown }) => setAdmin(!!r.data));
    db.rpc("forn_integrado").then((r: { data: unknown }) => setFornInteg(!!r.data));
    // Conta marcada como "só parceiro": não usa o painel da loja, vai direto para a área do parceiro (o admin dentro do painel dele não é barrado).
    let comoAdmin = false;
    try { comoAdmin = !!localStorage.getItem("catalogol:admin-sessao"); } catch {}
    if ((l as { so_parceiro?: boolean } | null)?.so_parceiro && !comoAdmin) return router.replace("/parceiro");
    if (!l) {
      // Atendente do suporte não tem loja: vai direto para a caixa de entrada.
      const { data: at } = await db.rpc("eh_atendente");
      if (at) return router.replace("/admin/suporte");
    }
    setLoja((l as LojaPainel) ?? null);
    setEstado(l ? "ok" : "sem-loja");
  }, [db, router]);

  useEffect(() => {
    carrega();
  }, [carrega]);

  // Tema do painel (claro é o padrão). Guardado no aparelho e na conta, para valer em qualquer lugar.
  const [escuro, setEscuro] = useState(false);
  useEffect(() => {
    Promise.resolve().then(() => { try { if (localStorage.getItem("catalogol:painel-tema") === "escuro") setEscuro(true); } catch {} });
    db.auth.getUser().then((r: { data: { user: { user_metadata?: Record<string, unknown> } | null } }) => {
      const t = r.data.user?.user_metadata?.painel_tema;
      if (t === "escuro" || t === "claro") { setEscuro(t === "escuro"); try { localStorage.setItem("catalogol:painel-tema", t); } catch {} }
    }, () => {});
  }, [db]);
  function trocaTema() {
    const novo = !escuro;
    setEscuro(novo);
    const t = novo ? "escuro" : "claro";
    try { localStorage.setItem("catalogol:painel-tema", t); } catch {}
    db.auth.updateUser({ data: { painel_tema: t } }).then(() => {}, () => {});
  }

  // Sinal de presença: o admin vê se o lojista está online (aba aberta e visível) e quando entrou por último.
  // Tudo em try/catch: em navegadores com armazenamento bloqueado (webview do Instagram, aba anônima) o localStorage
  // lança erro e o sinal nunca era enviado. Também bate ao mexer na tela e ao trocar de página, não só a cada 2 min.
  useEffect(() => {
    let ultimo = 0;
    const bate = (forca = false) => {
      try {
        if (document.visibilityState !== "visible") return;
        let admin = false;
        try { admin = !!localStorage.getItem("catalogol:admin-sessao"); } catch {}
        if (admin) return;
        const agora = Date.now();
        if (!forca && agora - ultimo < 60_000) return;
        ultimo = agora;
        db.rpc("registrar_acesso").then(() => {}, () => { ultimo = 0; });
      } catch {}
    };
    bate(true);
    const t = setInterval(() => bate(true), 120_000);
    const aoVoltar = () => bate();
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    window.addEventListener("pointerdown", aoVoltar, { passive: true });
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", aoVoltar); window.removeEventListener("focus", aoVoltar); window.removeEventListener("pointerdown", aoVoltar); };
  }, [db, caminho]);

  // Admin trabalhando dentro do painel de um cliente: guarda a sessão dele para o botão "Voltar ao admin".
  const [modoAdmin, setModoAdmin] = useState(false);
  const [voltarParceiro, setVoltarParceiro] = useState(false);
  useEffect(() => { try { const g = localStorage.getItem("catalogol:admin-sessao"); setModoAdmin(!!g); setVoltarParceiro(!!g && JSON.parse(g)?.voltar === "/parceiro"); } catch {} }, []);
  async function voltaAdmin() {
    try {
      const guardada = JSON.parse(localStorage.getItem("catalogol:admin-sessao") ?? "null");
      if (guardada?.access_token && guardada?.refresh_token) await db.auth.setSession({ access_token: guardada.access_token, refresh_token: guardada.refresh_token });
      localStorage.removeItem("catalogol:admin-sessao");
      if (guardada?.voltar === "/parceiro") return window.location.assign("/parceiro");
    } catch {}
    window.location.assign("/admin");
  }

  useEffect(() => setAberto(false), [caminho]);
  // Loja nova que ainda não pagou: só vê Minha assinatura e Suporte até o pagamento ser confirmado.
  const pendente = !!loja && !loja.ativa && !loja.em_desenvolvimento;
  const livrePendente = caminho.startsWith("/painel/assinatura") || caminho.startsWith("/painel/suporte");
  // A aba Fornecedor só existe para lojas ligadas a um fornecedor (chegam pelo link de divulgação dele).
  const temForn = !!(loja as (LojaPainel & { fornecedor_id?: string | null }) | null)?.fornecedor_id && fornInteg;
  const MENU_LOJA = temForn ? MENU : MENU.filter((m) => m.href !== "/painel/fornecedor");
  const menuUso = pendente ? MENU_LOJA.filter((m) => m.href === "/painel/assinatura" || m.href === "/painel/suporte") : MENU_LOJA;
  useEffect(() => {
    if (pendente && !livrePendente) router.replace("/painel/assinatura");
  }, [pendente, livrePendente, router]);
  // Com o menu aberto no celular, a página de trás não rola.
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = antes; };
  }, [aberto]);

  async function criaLoja(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { data: sessao } = await db.auth.getSession();
    let ref = "", forn = "", plano = "";
    try { ref = localStorage.getItem("catalogol:ref") ?? ""; forn = localStorage.getItem("catalogol:forn") ?? ""; plano = localStorage.getItem("catalogol:plano") ?? ""; } catch {}
    setMsg("Criando sua loja...");
    const r = await fetch("/api/conta/criar-loja", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessao.session!.access_token}` },
      body: JSON.stringify({ dono_nome: String(f.get("dono_nome") ?? "").trim(), nome: String(f.get("nome")).trim(), slug: String(f.get("slug") || ""), whatsapp: String(f.get("whatsapp")), cpf: String(f.get("cpf")), ref, forn, plano }),
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (/endereço|endereco/i.test(d.erro ?? "")) setPedeSlug(true);
      return setMsg(d.erro ?? "Não consegui criar a loja.");
    }
    try { localStorage.removeItem("catalogol:ref"); localStorage.removeItem("catalogol:forn"); localStorage.removeItem("catalogol:plano"); } catch {}
    setMsg("");
    setEscolheVenda(1);
    carrega();
  }

  async function confirmaModo(modo: Modo | null) {
    if (modo && loja) await salvaModoVenda(db, loja.id, modo);
    setEscolheVenda(0);
    router.replace("/painel/assinatura");
  }

  async function confirmaJaVende(itens: string[] | null) {
    if (itens && itens.length && loja) await salvaJaVende(db, loja.id, itens);
    setEscolheVenda(2);
  }

  async function confirmaOrigem(o: Origem | null) {
    if (o && loja) await salvaOrigem(db, loja.id, o);
    setEscolheVenda(3);
  }

  async function sair() {
    await db.auth.signOut();
    router.replace("/entrar");
  }

  async function criaSenha(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nova = String(f.get("senha"));
    if (nova.length < 8) return setSenhaMsg("A senha precisa ter pelo menos 8 caracteres.");
    if (nova !== String(f.get("repete"))) return setSenhaMsg("As duas senhas não são iguais.");
    setSenhaMsg("Salvando...");
    const { error } = await db.auth.updateUser({ password: nova, data: { trocar_senha: false } });
    if (error) return setSenhaMsg(/same|diferente|different/i.test(error.message) ? "Escolha uma senha diferente da provisória." : error.message);
    setSenhaMsg("");
    setTrocarSenha(false);
  }

  if (estado === "carregando")
    return (
      <div className="painel grid place-items-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/cubo.svg" alt="" className="h-14 w-auto animate-pulse" />
      </div>
    );

  if (trocarSenha) {
    const f = "w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px]";
    return (
      <div className="painel grid place-items-center p-4">
        <form onSubmit={criaSenha} className="p-entra w-full max-w-md space-y-4 rounded-3xl border border-zinc-200/80 bg-white p-8 shadow-xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/cubo.svg" alt="" className="h-12 w-auto" />
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">Crie sua senha</h1>
            <p className="mt-1 text-sm text-zinc-500">Esse é o seu primeiro acesso. Escolha uma senha só sua para as próximas vezes.</p>
          </div>
          <input name="senha" type="password" required minLength={8} autoComplete="new-password" placeholder="Nova senha (mín. 8 caracteres)" className={f} />
          <input name="repete" type="password" required minLength={8} autoComplete="new-password" placeholder="Repita a nova senha" className={f} />
          <button className="p-btn-primario w-full rounded-xl p-3.5 font-semibold">Salvar e entrar</button>
          {senhaMsg && <p className={`text-sm ${senhaMsg === "Salvando..." ? "text-zinc-500" : "text-red-600"}`}>{senhaMsg}</p>}
        </form>
      </div>
    );
  }

  if (escolheVenda === 1 && loja) {
    return (
      <div className="painel relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#0A5CFF] via-[#0646c9] to-[#031a4d] p-4">
        <div className="p-entra relative grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-black/30 md:grid-cols-[1fr_1.25fr]">
          <div className="flex flex-col p-5 sm:p-10 md:min-h-[520px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-8 w-auto self-start" />
            <div className="my-4 sm:my-8 md:mt-auto md:mb-0 md:pt-16">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">Você já está vendendo?</h1>
              <p className="mt-2 text-sm text-zinc-500">Selecione todas as opções que você usa atualmente.</p>
            </div>
            <div className="mt-auto hidden h-1.5 overflow-hidden rounded-full bg-zinc-200 md:block"><div className="h-full w-2/4 rounded-full bg-[#0A5CFF]" /></div>
          </div>
          <div className="flex flex-col justify-center gap-3 bg-zinc-50 p-5 sm:gap-5 sm:p-10">
            <button type="button" onClick={() => confirmaJaVende(null)} className="self-end text-sm font-semibold text-[#0A5CFF]">Pular</button>
            <EscolhaJaVende valor={jaVende} onChange={setJaVende} />
            <button type="button" onClick={() => confirmaJaVende(jaVende)} className="w-fit rounded-full bg-[#0A5CFF] px-7 py-3 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:bg-[#0848cc]">Continuar →</button>
          </div>
        </div>
      </div>
    );
  }

  if (escolheVenda === 2 && loja) {
    return (
      <div className="painel relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#0A5CFF] via-[#0646c9] to-[#031a4d] p-4">
        <div className="p-entra relative grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-black/30 md:grid-cols-[1fr_1.25fr]">
          <div className="flex flex-col p-5 sm:p-10 md:min-h-[520px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-8 w-auto self-start" />
            <div className="my-4 sm:my-8 md:mt-auto md:mb-0 md:pt-16">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">De onde vêm os seus produtos?</h1>
              <p className="mt-2 text-sm text-zinc-500">Assim a gente sabe se você envia ou se o fornecedor envia por você.</p>
            </div>
            <div className="mt-auto hidden h-1.5 overflow-hidden rounded-full bg-zinc-200 md:block"><div className="h-full w-3/4 rounded-full bg-[#0A5CFF]" /></div>
          </div>
          <div className="flex flex-col justify-center gap-3 bg-zinc-50 p-5 sm:gap-5 sm:p-10">
            <button type="button" onClick={() => confirmaOrigem(null)} className="self-end text-sm font-semibold text-[#0A5CFF]">Pular</button>
            <EscolhaOrigem valor={origem} onChange={setOrigem} />
            <button type="button" onClick={() => confirmaOrigem(origem)} className="w-fit rounded-full bg-[#0A5CFF] px-7 py-3 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:bg-[#0848cc]">Continuar →</button>
          </div>
        </div>
      </div>
    );
  }

  if (escolheVenda === 3 && loja) {
    return (
      <div className="painel relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#0A5CFF] via-[#0646c9] to-[#031a4d] p-4">
        <div className="p-entra relative grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-black/30 md:grid-cols-[1fr_1.25fr]">
          <div className="flex flex-col p-5 sm:p-10 md:min-h-[520px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-8 w-auto self-start" />
            <div className="my-4 sm:my-8 md:mt-auto md:mb-0 md:pt-16">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">Como você vai vender na sua loja?</h1>
              <p className="mt-2 text-sm text-zinc-500">Isso ajuda a personalizar a sua experiência. Dá pra mudar depois em Configurações.</p>
            </div>
            <div className="mt-auto hidden h-1.5 overflow-hidden rounded-full bg-zinc-200 md:block"><div className="h-full w-full rounded-full bg-[#0A5CFF]" /></div>
          </div>
          <div className="flex flex-col justify-center gap-3 bg-zinc-50 p-5 sm:gap-5 sm:p-10">
            <button type="button" onClick={() => confirmaModo(null)} className="self-end text-sm font-semibold text-[#0A5CFF]">Pular</button>
            <EscolhaModo valor={modoNovo} onChange={setModoNovo} />
            <button type="button" onClick={() => confirmaModo(modoNovo)} className="w-fit rounded-full bg-[#0A5CFF] px-7 py-3 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:bg-[#0848cc]">Continuar →</button>
          </div>
        </div>
      </div>
    );
  }

  if (estado === "sem-loja" || !loja) {
    const f = "mt-1.5 w-full rounded-xl border border-zinc-300 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-[#0A5CFF] focus:ring-4 focus:ring-[#0A5CFF]/15";
    const rot = "block text-[13px] font-medium text-zinc-600";
    return (
      <div className="painel relative grid min-h-screen place-items-center overflow-hidden bg-gradient-to-br from-[#0A5CFF] via-[#0646c9] to-[#031a4d] p-4">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-[#00D4FF]/25 blur-3xl" />
        <form onSubmit={criaLoja} className="p-entra relative grid w-full max-w-4xl overflow-hidden rounded-[28px] bg-white shadow-2xl shadow-black/30 md:grid-cols-[1fr_1.15fr]">
          <div className="flex flex-col p-5 sm:p-10 md:min-h-[520px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo/wordmark-claro.png" alt="Catalogol" className="h-8 w-auto self-start" />
            <div className="my-4 sm:my-8 md:mt-auto md:mb-0 md:pt-16">
              <h1 className="text-[26px] font-extrabold leading-tight tracking-tight sm:text-3xl">Vamos começar a criar sua loja agora mesmo!</h1>
              <p className="mt-2 text-sm text-zinc-500">Leva menos de um minuto. Depois é só importar seus produtos.</p>
            </div>
            <div className="mt-auto hidden h-1.5 overflow-hidden rounded-full bg-zinc-200 md:block"><div className="h-full w-1/4 rounded-full bg-[#0A5CFF]" /></div>
          </div>
          <div className="flex flex-col justify-center gap-3 bg-zinc-50 p-5 sm:gap-4 sm:p-10">
            <label className={rot}>Seu nome completo
              <input name="dono_nome" required autoComplete="name" placeholder="Nome e sobrenome" className={f} />
            </label>
            <label className={rot}>Nome da sua marca
              <input name="nome" required placeholder="Ex.: Zent Store" className={f} />
            </label>
            <label className={rot}>WhatsApp (com DDD)
              <input name="whatsapp" required inputMode="tel" placeholder="(21) 99999-9999" className={f} />
            </label>
            <label className={rot}>CPF (maior de 18 anos)
              <input name="cpf" required inputMode="numeric" maxLength={14} placeholder="Só números" className={f} />
            </label>
            {pedeSlug && (
              <label className={rot}>Endereço da loja
                <div className="mt-1.5 flex items-center rounded-xl border border-zinc-300 bg-white focus-within:border-[#0A5CFF]">
                  <input name="slug" placeholder="minhaloja" className="min-w-0 flex-1 rounded-xl bg-transparent px-4 py-3 text-[15px] outline-none" />
                  <span className="pr-3 text-sm text-zinc-400">.catalogol.com</span>
                </div>
              </label>
            )}
            <p className="text-xs text-zinc-500">Cada CPF pode ter apenas uma conta. Não guardamos o número, só uma assinatura dele para evitar contas repetidas.</p>
            {msg && <p className={`text-sm ${msg === "Criando sua loja..." ? "text-zinc-500" : "text-red-600"}`}>{msg}</p>}
            <button className="w-fit rounded-full bg-[#0A5CFF] px-7 py-3 text-[15px] font-bold text-white shadow-lg shadow-[#0A5CFF]/30 transition hover:bg-[#0848cc]">Começar →</button>
          </div>
        </form>
      </div>
    );
  }

  const ativo = (href: string) => (href === "/painel" ? caminho === "/painel" : caminho.startsWith(href));
  const inicial = (loja.nome || "?").trim().charAt(0).toUpperCase();
  const nav = (
    <nav className="flex flex-col gap-1 px-3 py-2">
      {menuUso.map((m) => {
        const ehProdutos = m.href.endsWith("/produtos");
        const on = ativo(m.href);
        return (
          <div key={m.href}>
            <Link href={m.href} className={`group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${on && !ehProdutos ? "p-menu-ativo" : on && ehProdutos ? "bg-white/10 text-white" : "text-sky-100/70 hover:bg-white/8 hover:text-white"}`}>
              <Icone d={m.icone} />
              {m.rotulo}
            </Link>
            {ehProdutos && on && (
              <div className="ml-[1.35rem] mt-1 mb-1 flex flex-col gap-0.5 border-l border-white/15 pl-3">
                {SUB_PRODUTOS.map((sp) => {
                  const sub = SUB_PRODUTOS.slice(1).some((x) => caminho.startsWith(x.href));
                  const marcado = sp.href === "/painel/produtos" ? !sub : caminho.startsWith(sp.href);
                  return (
                    <Link key={sp.href} href={sp.href} className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${marcado ? "p-menu-ativo" : "text-sky-100/65 hover:bg-white/8 hover:text-white"}`}>
                      {sp.rotulo}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  const rodape = (
    <div className="mt-auto space-y-2 p-3">
      <div className="flex items-center gap-3 rounded-xl bg-white/8 p-3 ring-1 ring-white/10">
        {loja.logo_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={loja.logo_url} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain p-0.5" />
        ) : (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#0A5CFF] to-[#00B8FF] text-sm font-extrabold text-white">{inicial}</span>
        )}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{loja.nome}</p>
          <p className="truncate text-xs text-sky-100/60">{email}</p>
        </div>
      </div>
      <div className="flex gap-2 text-[13px] font-semibold">
        {admin && <Link href="/admin" className="flex-1 rounded-lg px-3 py-2 text-center text-sky-100/75 ring-1 ring-white/10 hover:bg-white/8 hover:text-white">Admin</Link>}
        <button onClick={sair} className="flex-1 rounded-lg px-3 py-2 text-sky-100/75 ring-1 ring-white/10 hover:bg-white/8 hover:text-white">Sair</button>
      </div>
    </div>
  );

  const marca = (
    <div className="flex items-center gap-2.5 px-5 pb-3 pt-5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/cubo.svg" alt="" className="h-8 w-auto" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/wordmark-escuro.png" alt="Catalogol" className="h-[18px] w-auto" />
    </div>
  );

  return (
    <LojaCtx.Provider value={{ loja, email, db, recarrega: carrega }}>
      <AvisoProvider>
      <div className={`painel flex${escuro ? " painel-escuro" : ""}`}>
        {/* menu lateral (desktop) */}
        <aside className="p-lateral sticky top-0 hidden h-dvh w-64 shrink-0 flex-col md:flex">
          {marca}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
            <p className="px-6 pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-sky-200/40">Menu</p>
            {nav}
            {rodape}
          </div>
        </aside>

        <div className="min-w-0 max-w-full flex-1 overflow-x-clip">
          {/* barra superior */}
          <header className="sticky top-0 z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-zinc-200/70 bg-white/80 px-4 py-2.5 backdrop-blur-md sm:flex-nowrap sm:px-6 sm:py-3">
            <button className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-white md:hidden" aria-label="Menu" onClick={() => setAberto(true)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <div className="min-w-0 flex-1 sm:flex-none">
              <p className="truncate text-sm font-bold text-zinc-900">{loja.nome}</p>
              <p className="hidden truncate text-xs text-zinc-500 sm:block">{loja.slug}.catalogol.com</p>
            </div>
            {/* avisos e atalhos: no celular ficam numa linha própria, embaixo; no computador seguem inline */}
            <div className="order-last flex w-full flex-wrap items-center gap-2 empty:hidden sm:contents">
            {loja.ativa && loja.pago_ate && loja.pago_ate < hojeBr() && <Link href="/painel/assinatura" className="whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">Assinatura vencida</Link>}
            {loja?.em_desenvolvimento && <span className="whitespace-nowrap rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-600/25">Em desenvolvimento</span>}
            {pendente && <span className="whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/25">Aguardando pagamento</span>}
            {modoAdmin && <button onClick={voltaAdmin} className="whitespace-nowrap rounded-xl border border-violet-300 bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800 hover:bg-violet-100">{voltarParceiro ? "← Voltar ao meu painel" : "← Voltar ao admin"}</button>}
            </div>
            <BarraPremiacao />
            <button type="button" onClick={trocaTema} title={escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro"} aria-label={escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro"} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100">
              {escuro
                ? <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
                : <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>}
            </button>
            <a href={`https://${loja.slug}.catalogol.com`} target="_blank" rel="noopener noreferrer" className="p-btn-primario inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-semibold sm:ml-0 sm:px-4">
              Ver loja
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M8 7h9v9" /></svg>
            </a>
            <MenuConta nome={loja.nome} logo={loja.logo_url ?? null} email={email} admin={!!admin} onSair={sair} />
          </header>

          {/* menu lateral (celular) */}
          {aberto && (
            <div className="fixed inset-0 z-40 md:hidden">
              <div className="absolute inset-0 bg-[#060d22]/60 backdrop-blur-sm" onClick={() => setAberto(false)} />
              <div className="p-lateral absolute left-0 top-0 flex h-dvh w-72 flex-col shadow-xl">
                {marca}
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain" style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y", paddingBottom: "env(safe-area-inset-bottom)" }}>
                  <p className="px-6 pb-1 pt-4 text-[11px] font-bold uppercase tracking-[0.14em] text-sky-200/40">Menu</p>
                  {nav}
                  {rodape}
                </div>
              </div>
            </div>
          )}

          <main key={caminho} className="p-entra mx-auto max-w-5xl p-4 pb-28 sm:p-8 md:pb-8">{children}</main>

          {/* barra de abas (celular), estilo iOS com ícones de contorno */}
          <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/85 backdrop-blur-xl md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
            <ul className="mx-auto flex max-w-lg items-stretch justify-around px-2 pt-1.5 pb-1.5">
              {(pendente ? menuUso : MENU.filter((m) => PRINCIPAIS.includes(m.href))).map((m) => {
                const on = ativo(m.href);
                return (
                  <li key={m.href} className="flex-1">
                    <Link href={m.href} aria-current={on ? "page" : undefined} className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold transition ${on ? "text-[#0A5CFF]" : "text-zinc-400"}`}>
                      <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth={on ? 2 : 1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={m.icone} /></svg>
                      {m.rotulo}
                    </Link>
                  </li>
                );
              })}
              <li className="flex-1">
                <button type="button" onClick={() => setAberto(true)} aria-label="Abrir menu completo" className="flex w-full flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10.5px] font-semibold text-zinc-400 transition active:text-[#0A5CFF]">
                  <svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 7h16M4 12h16M4 17h16" /></svg>
                  Menu
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
      {!modoAdmin && !caminho.startsWith("/painel/assinatura") && !loja.em_desenvolvimento && <RenovaPopup pagoAte={loja.pago_ate} ativa={loja.ativa} nome={loja.nome} />}
      {!modoAdmin && !loja.dono_nome && !loja.em_desenvolvimento && <PedeNome />}
      </AvisoProvider>
    </LojaCtx.Provider>
  );
}
