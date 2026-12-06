/** Regras e chamadas à API da Vercel para domínio próprio das lojas. */
const API = "https://api.vercel.com";
const RESERVADO = /(^|\.)(catalogol\.com|vercel\.app|vercel\.com|localhost)$/i;

export function normalizaDominio(entrada: string): string | null {
  const d = entrada.trim().toLowerCase().replace(/^https?:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/\.$/, "");
  if (!d || d.length > 253) return null;
  if (!/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) return null;
  if (RESERVADO.test(d)) return null;
  return d;
}

/** "loja.com.br" é raiz; "www.loja.com.br" ou "shop.loja.com.br" são subdomínios. */
export function ehRaiz(d: string): boolean {
  const partes = d.split(".");
  if (partes.length <= 2) return true;
  return partes.length === 3 && /^(com|net|org|gov|edu|ind|art|eco)$/.test(partes[1]) && partes[2].length === 2;
}

function cfg() {
  const token = process.env.VERCEL_API_TOKEN;
  const projeto = process.env.VERCEL_PROJECT_ID;
  if (!token || !projeto) throw new Error("O domínio próprio ainda não foi ligado no servidor (faltam VERCEL_API_TOKEN e VERCEL_PROJECT_ID).");
  const time = process.env.VERCEL_TEAM_ID;
  return { token, projeto, q: time ? `?teamId=${encodeURIComponent(time)}` : "" };
}

async function vercel(caminho: string, init?: RequestInit, extraQuery = "") {
  const { token, q } = cfg();
  const url = `${API}${caminho}${q}${extraQuery ? (q ? "&" : "?") + extraQuery : ""}`;
  const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) }, cache: "no-store" });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, d: d as Record<string, unknown> & { error?: { code?: string; message?: string } } };
}

export type Verificacao = { type: string; domain: string; value: string; reason?: string };
export type EstadoDominio = { verificado: boolean; configurado: boolean; verificacao: Verificacao[]; erro?: string };

export async function adicionaDominio(dominio: string, redirecionaPara?: string): Promise<EstadoDominio> {
  const { projeto } = cfg();
  const r = await vercel(`/v10/projects/${projeto}/domains`, { method: "POST", body: JSON.stringify(redirecionaPara ? { name: dominio, redirect: redirecionaPara, redirectStatusCode: 308 } : { name: dominio }) });
  if (!r.ok && r.d.error?.code !== "domain_already_in_use" && r.d.error?.code !== "domain_already_exists") {
    const code = r.d.error?.code;
    if (code === "domain_already_in_use_by_other_team") throw new Error("Este domínio já está em uso em outra conta da Vercel.");
    throw new Error(r.d.error?.message ?? "Não consegui adicionar o domínio.");
  }
  return estadoDominio(dominio);
}

export async function estadoDominio(dominio: string): Promise<EstadoDominio> {
  const { projeto } = cfg();
  let p = await vercel(`/v9/projects/${projeto}/domains/${dominio}`);
  if (!p.ok) return { verificado: false, configurado: false, verificacao: [], erro: "Domínio não encontrado no servidor." };
  let verificado = Boolean(p.d.verified);
  if (!verificado) {
    const v = await vercel(`/v9/projects/${projeto}/domains/${dominio}/verify`, { method: "POST" });
    if (v.ok) { p = v; verificado = Boolean(v.d.verified); }
  }
  const c = await vercel(`/v6/domains/${dominio}/config`);
  const configurado = c.ok && c.d.misconfigured === false;
  return { verificado, configurado, verificacao: verificado ? [] : ((p.d.verification as Verificacao[]) ?? []) };
}

export async function removeDominio(dominio: string): Promise<void> {
  const { projeto } = cfg();
  await vercel(`/v9/projects/${projeto}/domains/${dominio}`, { method: "DELETE" });
}
