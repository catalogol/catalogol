import { clienteAdmin } from "@/lib/supabase/admin";

const API = "https://api.superfrete.com";
import { SERVICOS_FRETE } from "@/lib/frete-servicos";
export { SERVICOS_FRETE };

export type ConfigFrete = { token: string | null; cep_origem: string | null; peso_g: number; altura_cm: number; largura_cm: number; comprimento_cm: number; servicos: string[]; gratis_acima: number | null; prazo_extra: number };
export type OpcaoFrete = { id: string; nome: string; empresa: string; preco: number; prazo: number | null };

export async function configFrete(lojaId: string): Promise<ConfigFrete | null> {
  const { data } = await clienteAdmin().from("lojas_frete").select("token,cep_origem,peso_g,altura_cm,largura_cm,comprimento_cm,servicos,gratis_acima,prazo_extra").eq("loja_id", lojaId).maybeSingle();
  if (!data?.token || !data.cep_origem) return null;
  return { ...data, altura_cm: Number(data.altura_cm), largura_cm: Number(data.largura_cm), comprimento_cm: Number(data.comprimento_cm), gratis_acima: data.gratis_acima != null ? Number(data.gratis_acima) : null } as ConfigFrete;
}

const userAgent = () => `Catalogol/1.0 (${process.env.ADMIN_EMAIL ?? "contato@nimbusmidias.com"})`;

/** Cota o frete na SuperFrete (com o token da própria loja). Cada peça empilha na altura da caixa. */
export async function cotaFrete(cfg: ConfigFrete, cepDestino: string, pecas: number): Promise<OpcaoFrete[]> {
  const cep = cepDestino.replace(/\D/g, "");
  if (cep.length !== 8) throw new Error("CEP inválido.");
  const n = Math.max(1, Math.min(pecas, 50));
  const servicos = SERVICOS_FRETE.filter((s) => cfg.servicos.includes(s.id)).map((s) => s.id);
  if (!servicos.length) throw new Error("Nenhum serviço de frete ativo.");
  const r = await fetch(`${API}/api/v0/calculator`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${cfg.token}`, "User-Agent": userAgent() },
    body: JSON.stringify({
      from: { postal_code: cfg.cep_origem!.replace(/\D/g, "") },
      to: { postal_code: cep },
      services: servicos.join(","),
      package: {
        height: Math.max(2, Math.round(cfg.altura_cm * n * 10) / 10),
        width: Math.max(11, cfg.largura_cm),
        length: Math.max(16, cfg.comprimento_cm),
        weight: Math.max(0.1, Math.round(cfg.peso_g * n) / 1000),
      },
    }),
    cache: "no-store",
  });
  const d = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(d)) throw new Error(r.status === 401 ? "Token da SuperFrete inválido." : (d?.message ?? "Não consegui consultar o frete."));
  return d
    .filter((o: { has_error?: boolean; error?: unknown; price?: unknown }) => !o.has_error && !o.error && Number(o.price) > 0)
    .map((o: { id: number | string; name?: string; price: number | string; delivery_time?: number; delivery_range?: { max?: number }; company?: { name?: string } | string }) => ({
      id: String(o.id),
      nome: SERVICOS_FRETE.find((s) => s.id === String(o.id))?.nome ?? String(o.name ?? "Frete"),
      empresa: typeof o.company === "string" ? o.company : (o.company?.name ?? ""),
      preco: Math.round(Number(o.price) * 100) / 100,
      prazo: (o.delivery_range?.max ?? o.delivery_time ?? null) != null ? Number(o.delivery_range?.max ?? o.delivery_time) + cfg.prazo_extra : null,
    }))
    .sort((a: OpcaoFrete, b: OpcaoFrete) => a.preco - b.preco);
}
