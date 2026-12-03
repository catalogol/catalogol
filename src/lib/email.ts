/** Envia e-mail pelo Resend. Se a chave não estiver configurada, não faz nada (o resto do sistema segue normal). */
export async function enviaEmail({ para, assunto, html }: { para: string; assunto: string; html: string }): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave || !para) return false;
  const de = process.env.EMAIL_FROM || "Catalogol <onboarding@resend.dev>";
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: de, to: [para], subject: assunto, html }),
  }).catch(() => null);
  return !!r?.ok;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Moldura simples e limpa para os e-mails da plataforma. */
export function modeloEmail(titulo: string, linhas: string[], botao?: { texto: string; url: string }): string {
  const corpo = linhas.map((l) => `<p style="margin:0 0 10px;font-size:15px;line-height:1.5;color:#1f2a44">${esc(l).replace(/\n/g, "<br>")}</p>`).join("");
  const b = botao ? `<p style="margin:22px 0 0"><a href="${botao.url}" style="background:#0A5CFF;color:#fff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:12px;display:inline-block">${esc(botao.texto)}</a></p>` : "";
  return `<div style="background:#f3f6fc;padding:24px;font-family:Arial,Helvetica,sans-serif"><div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:28px"><p style="margin:0 0 16px;font-size:12px;font-weight:700;letter-spacing:.15em;color:#0A5CFF">CATALOGOL</p><h1 style="margin:0 0 16px;font-size:20px;color:#0b1530">${esc(titulo)}</h1>${corpo}${b}</div></div>`;
}
