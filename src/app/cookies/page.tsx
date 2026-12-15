import type { Metadata } from "next";
import { EMAIL_CONTATO, Pagina } from "../_legal/Pagina";

export const metadata: Metadata = { title: "Política de Cookies | Catalogol", description: "Quais cookies o Catalogol usa e como você controla." };

export default function Cookies() {
  return (
    <Pagina titulo="Política de Cookies" atualizado="14 de dezembro de 2026">
      <p>Cookies são pequenos arquivos que um site guarda no seu aparelho. Esta política explica como o <b>Catalogol</b> (catalogol.com), operado pela <b>Nimbus Midias LTDA</b>, usa cookies e tecnologias parecidas (como o armazenamento local do navegador).</p>

      <h2>1. Cookies que usamos</h2>
      <ul>
        <li><b>Estritamente necessários:</b> mantêm você conectado ao painel, protegem a sessão e lembram escolhas básicas. Sem eles o serviço não funciona e por isso não pedem consentimento.</li>
        <li><b>Preferências:</b> lembram, por exemplo, se você já fechou um aviso.</li>
      </ul>
      <p>O site do Catalogol não usa cookies de publicidade. Se passarmos a usar ferramentas de medição de audiência, vamos pedir o seu consentimento antes de ativá-las e atualizar esta página.</p>

      <h2>2. Lojas criadas no Catalogol</h2>
      <p>Cada loja é responsável pelas ferramentas que instala. Quando o lojista ativa ferramentas como Meta Pixel, TikTok Pixel, Google Analytics ou Google Ads, a loja mostra o seu próprio aviso de cookies e <b>só ativa essas ferramentas depois que você aceita</b>. As regras de cada loja estão na página Política de cookies do rodapé dela.</p>

      <h2>3. Como controlar</h2>
      <p>Você pode apagar ou bloquear cookies nas configurações do navegador. Ao limpar os dados do site, o aviso de cookies das lojas aparece de novo e você pode escolher outra vez. Bloquear os cookies necessários pode impedir o login e o uso do painel.</p>

      <h2>4. Contato</h2>
      <p>Dúvidas sobre esta política ou sobre seus dados: <a href={`mailto:${EMAIL_CONTATO}`} className="font-semibold text-[#0A5CFF] underline">{EMAIL_CONTATO}</a>. Veja também a <a href="/privacidade" className="font-semibold text-[#0A5CFF] underline">Política de Privacidade</a>.</p>
    </Pagina>
  );
}
