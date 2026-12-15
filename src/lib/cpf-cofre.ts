import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { clienteAdmin } from "@/lib/supabase/admin";
import { soNumeros } from "@/lib/cpf";

// Só no servidor. A chave vem de CPF_PEPPER (ou, na falta, da chave de serviço), nunca vai para o navegador.
const chave = () => createHash("sha256").update("cpf-cofre:" + (process.env.CPF_PEPPER ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "")).digest();

function cifra(txt: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const enc = Buffer.concat([c.update(txt, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}
function decifra(v: string): string | null {
  try {
    const [iv, tag, enc] = v.split(".").map((p) => Buffer.from(p, "base64"));
    const d = createDecipheriv("aes-256-gcm", chave(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Guarda o CPF/CNPJ (só dígitos) da loja, criptografado. Falhar aqui nunca deve travar o cadastro. */
export async function guardaCpf(lojaId: string, documento: string) {
  const d = soNumeros(documento);
  if (d.length !== 11 && d.length !== 14) return;
  await clienteAdmin().from("lojas_cpf").upsert({ loja_id: lojaId, cifrado: cifra(d), atualizado_em: new Date().toISOString() }, { onConflict: "loja_id" });
}

export async function lerCpf(lojaId: string): Promise<string | null> {
  const { data } = await clienteAdmin().from("lojas_cpf").select("cifrado").eq("loja_id", lojaId).maybeSingle();
  return data?.cifrado ? decifra(data.cifrado as string) : null;
}
