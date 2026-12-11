import { redirect } from "next/navigation";

/** Endereço antigo do cadastro: leva para a tela de criar conta em /entrar, mantendo ref, f (fornecedor) e plano. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const novo = new URLSearchParams({ modo: "criar" });
  for (const k of ["ref", "f", "plano"]) {
    const v = q[k];
    const valor = Array.isArray(v) ? v[0] : v;
    if (valor) novo.set(k, valor.slice(0, 60));
  }
  redirect(`/entrar?${novo.toString()}`);
}
