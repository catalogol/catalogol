import { clienteAdmin } from "@/lib/supabase/admin";
import { aplicaCupom, type ResultadoCupom } from "@/lib/cupom";
import { configFrete, cotaFrete, type OpcaoFrete } from "@/lib/frete";
import { configFixo, opcaoFixa } from "@/lib/frete-fixo";

export type ItemCalc = { id?: string; nome?: string; tamanho?: string; qtd: number; preco: number | null; personalizacao?: string };
export type Valores = {
  subtotal: number | null;
  desconto: number;
  frete: number | null;
  total: number | null;
  freteAtivo: boolean;
  opcoes: OpcaoFrete[];
  escolhido: OpcaoFrete | null;
  cupom: ResultadoCupom | null;
  erroFrete?: string;
};

const arred = (n: number) => Math.round(n * 100) / 100;

/** Preços sempre vindos do banco: o que o navegador envia não vale para cobrar. */
async function precosReais(lojaId: string, itens: ItemCalc[]): Promise<ItemCalc[]> {
  const { data: lj } = await clienteAdmin().from("lojas").select("personalizacao_ativa,personalizacao_valor").eq("id", lojaId).maybeSingle();
  const taxaPers = lj?.personalizacao_ativa ? Number(lj.personalizacao_valor ?? 0) : 0;
  const ids = [...new Set(itens.map((i) => i.id).filter((x): x is string => !!x && /^[0-9a-f-]{36}$/i.test(x)))];
  if (!ids.length) return itens;
  const { data } = await clienteAdmin().from("produtos").select("id,preco").eq("loja_id", lojaId).in("id", ids);
  const mapa = new Map((data ?? []).map((p: { id: string; preco: number | null }) => [p.id, p.preco != null ? Number(p.preco) : null]));
  return itens.map((i) => {
    if (!i.id || !mapa.has(i.id)) return i;
    const base = mapa.get(i.id) ?? null;
    return { ...i, preco: base != null && i.personalizacao ? Math.round((base + taxaPers) * 100) / 100 : base };
  });
}

export async function calculaValores(a: { lojaId: string; itens: ItemCalc[]; cep?: string | null; freteServico?: string | null; cupom?: string | null; ignoraPedido?: string }): Promise<Valores> {
  const itens = (await precosReais(a.lojaId, a.itens)).map((i) => ({ ...i, qtd: Math.max(1, Math.min(Math.floor(Number(i.qtd) || 1), 100)) }));
  const semPreco = itens.some((i) => i.preco == null);
  const subtotal = semPreco ? null : arred(itens.reduce((s, i) => s + Number(i.preco) * i.qtd, 0));
  const cupom = a.cupom && subtotal != null ? await aplicaCupom(a.lojaId, a.cupom, subtotal, a.ignoraPedido) : null;
  const desconto = cupom?.ok ? cupom.desconto : 0;
  const liquido = subtotal != null ? arred(subtotal - desconto) : null;

  const cfg = await configFrete(a.lojaId);
  const fixo = await configFixo(a.lojaId);
  const freteAtivo = !!cfg || !!fixo?.ativo;
  let opcoes: OpcaoFrete[] = [];
  let escolhido: OpcaoFrete | null = null;
  let erroFrete: string | undefined;
  const cep = (a.cep ?? "").replace(/\D/g, "");
  if (freteAtivo && cep.length === 8) {
    if (cfg) {
      try {
        opcoes = await cotaFrete(cfg, cep, itens.reduce((s, i) => s + i.qtd, 0));
        if (cfg.gratis_acima != null && liquido != null && liquido >= cfg.gratis_acima && opcoes.length) {
          // Frete grátis vale para a opção mais barata; as demais continuam com o preço normal.
          const barata = opcoes.reduce((m, o) => (o.preco < m.preco ? o : m));
          opcoes = opcoes.map((o) => (o.id === barata.id ? { ...o, preco: 0 } : o));
        }
      } catch (e) {
        erroFrete = e instanceof Error ? e.message : "Não consegui calcular o frete.";
      }
    }
    const fixa = fixo ? opcaoFixa(fixo, cep, liquido) : null;
    if (fixa) opcoes = [...opcoes, fixa].sort((x, y) => x.preco - y.preco);
    if (cupom?.ok && cupom.freteGratis && opcoes.length) {
      const barata = opcoes.reduce((m, o) => (o.preco < m.preco ? o : m));
      opcoes = opcoes.map((o) => (o.id === barata.id ? { ...o, preco: 0 } : o));
    }
    escolhido = opcoes.find((o) => o.id === a.freteServico) ?? null;
    if (opcoes.length) erroFrete = undefined;
    else if (!erroFrete) erroFrete = cfg ? "Nenhuma transportadora atende este CEP." : "Não entregamos neste CEP.";
  }
  const frete = escolhido ? escolhido.preco : null;
  const total = liquido != null ? arred(liquido + (frete ?? 0)) : null;
  return { subtotal, desconto, frete, total, freteAtivo, opcoes, escolhido, cupom, erroFrete };
}
