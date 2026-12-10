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

/** Moldura dos e-mails da plataforma: faixa azul com a marca, cartão branco, resumo em caixa e botão. Fixa em tema claro (não vira roxo no modo escuro do Gmail). */
export function modeloEmail(titulo: string, linhas: string[], botao?: { texto: string; url: string }): string {
  const site = "https://catalogol.com";
  const [primeira, ...resto] = linhas;
  const detalhes = (botao ? linhas : [primeira, ...resto]).filter(Boolean);
  const caixa = detalhes
    .map((l, i) => `<tr><td style="padding:11px 16px;font-size:15px;line-height:1.45;color:#1b2540;${i > 0 ? "border-top:1px solid #e6ebf5;" : ""}">${esc(l).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const b = botao
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 4px"><tr><td bgcolor="#0A5CFF" style="border-radius:12px"><a href="${botao.url}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${esc(botao.texto)}</a></td></tr></table>`
    : "";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"></head>
<body style="margin:0;padding:0;background:#eef2fa" bgcolor="#eef2fa">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#eef2fa"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif">
<tr><td bgcolor="#071a4d" style="background:#071a4d;border-radius:18px 18px 0 0;padding:22px 28px"><img src="${site}/logo/wordmark-escuro.png" alt="Catalogol" height="30" style="display:block;height:30px;width:auto;border:0"></td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;padding:30px 28px 26px">
<h1 style="margin:0 0 18px;font-size:22px;line-height:1.25;color:#0b1430;font-weight:800">${esc(titulo)}</h1>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f5f7fc" style="background:#f5f7fc;border:1px solid #e6ebf5;border-radius:12px">${caixa}</table>
${b}
</td></tr>
<tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 18px 18px;padding:0 28px 26px"><p style="margin:0;padding-top:18px;border-top:1px solid #e6ebf5;font-size:12px;line-height:1.5;color:#8591ab">Você recebeu este e-mail porque tem uma loja no Catalogol.<br><a href="${site}" style="color:#0A5CFF;text-decoration:none">catalogol.com</a></p></td></tr>
</table></td></tr></table></body></html>`;
}
