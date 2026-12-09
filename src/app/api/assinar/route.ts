import { clienteAdmin } from "@/lib/supabase/admin";
import { criaLoja, validaLoja } from "@/lib/cria-loja";

export const maxDuration = 60;

/**
 * Mini checkout da landing: cria a conta e a loja de uma vez. A loja fica aguardando o pagamento
 * (acesso liberado quando a mensalidade for confirmada). Nada é cobrado aqui.
 */
export async function POST(request: Request) {
  const c = await request.json().catch(() => null);
  const email = String(c?.email ?? "").trim().toLowerCase();
  const senha = String(c?.senha ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return Response.json({ erro: "Informe um e-mail válido." }, { status: 400 });
  if (senha.length < 6) return Response.json({ erro: "A senha precisa ter pelo menos 6 caracteres." }, { status: 400 });
  const v = validaLoja(c);
  if ("erro" in v) return Response.json({ erro: v.erro }, { status: 400 });

  const db = clienteAdmin();
  const { data: criado, error } = await db.auth.admin.createUser({ email, password: senha, email_confirm: true });
  if (error || !criado.user) {
    if (/already|registered|exists/i.test(error?.message ?? "")) return Response.json({ erro: "Este e-mail já tem conta. Entre no painel para continuar.", entrar: true }, { status: 409 });
    return Response.json({ erro: "Não consegui criar sua conta. Tente de novo." }, { status: 500 });
  }
  const r = await criaLoja(db, criado.user.id, c);
  if (!r.ok) {
    await db.auth.admin.deleteUser(criado.user.id); // não deixa conta sem loja pela metade
    return Response.json({ erro: r.erro }, { status: r.status });
  }
  return Response.json({ ok: true });
}
