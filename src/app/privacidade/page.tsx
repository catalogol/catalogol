import type { Metadata } from "next";
import { EMAIL_CONTATO, Pagina } from "../_legal/Pagina";

export const metadata: Metadata = { title: "Política de Privacidade | Catalogol", description: "Como o Catalogol coleta, usa e protege os seus dados." };

export default function Privacidade() {
  return (
    <Pagina titulo="Política de Privacidade" atualizado="14 de dezembro de 2026">
      <p>Esta política explica como o <b>Catalogol</b> (catalogol.com), operado pela <b>Nimbus Midias LTDA</b>, trata os dados pessoais de quem usa a plataforma, conforme a Lei Geral de Proteção de Dados (LGPD, Lei 13.709/2018).</p>

      <h2>1. Quem é o controlador dos dados</h2>
      <p>Para os dados dos lojistas (quem cria a conta e a loja), o controlador é a Nimbus Midias LTDA. Para os dados dos clientes que compram nas lojas, o controlador é o próprio lojista, e o Catalogol atua como operador, fornecendo a ferramenta.</p>

      <h2>2. Quais dados coletamos</h2>
      <ul>
        <li><b>Cadastro:</b> nome completo, e-mail, senha (guardada de forma protegida pelo nosso provedor de autenticação) e WhatsApp.</li>
        <li><b>Login com Google:</b> se você entrar com o Google, recebemos seu nome e e-mail. Não recebemos sua senha do Google nem acessamos seus contatos, e-mails ou arquivos.</li>
        <li><b>CPF:</b> usado apenas para identificar o titular e impedir contas duplicadas. Guardamos uma versão irreversível (hash) para essa verificação e, para preencher automaticamente a autorização do Pix Automático, o número também fica armazenado criptografado, acessível apenas pelo sistema.</li>
        <li><b>Dados da loja:</b> nome, endereço, logo, produtos, preços, pedidos e demais informações que você cadastra.</li>
        <li><b>Pagamentos:</b> a cobrança da mensalidade é feita por processadores de pagamento (Mercado Pago e Sync Pay). Os dados do cartão são digitados direto no ambiente deles e <b>não passam pelos nossos servidores</b>. Guardamos apenas o status e o valor do pagamento.</li>
        <li><b>Uso do painel:</b> registros de acesso e dados técnicos básicos (como data e horário de acesso) para segurança e funcionamento.</li>
      </ul>

      <h2>3. Para que usamos os dados</h2>
      <ul>
        <li>Criar e manter a sua conta e a sua loja online.</li>
        <li>Cobrar e confirmar a mensalidade, e renovar o seu plano.</li>
        <li>Prestar suporte e enviar avisos importantes sobre a sua conta (como vencimento e alterações do serviço).</li>
        <li>Garantir a segurança, prevenir fraudes e cumprir obrigações legais.</li>
      </ul>
      <p>As bases legais são a execução do contrato com você, o cumprimento de obrigações legais e o nosso legítimo interesse em manter o serviço seguro.</p>

      <h2>4. Com quem compartilhamos</h2>
      <p>Não vendemos seus dados. Compartilhamos apenas com prestadores necessários ao serviço: hospedagem e banco de dados (Vercel e Supabase), processamento de pagamentos (Mercado Pago e Sync Pay) e login com Google. Também podemos compartilhar dados quando a lei ou uma autoridade exigir.</p>

      <h2>5. Por quanto tempo guardamos</h2>
      <p>Enquanto a sua conta existir e pelo tempo necessário para cumprir obrigações legais e fiscais. Ao pedir a exclusão da conta, apagamos ou anonimizamos os dados, salvo os que a lei nos obriga a manter.</p>

      <h2>6. Seus direitos</h2>
      <p>Você pode pedir a confirmação do tratamento, acesso, correção, anonimização, portabilidade, informação sobre compartilhamento e a exclusão dos seus dados, além de revogar consentimentos. Para isso, escreva para <a className="font-semibold text-[#0A5CFF] hover:underline" href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.</p>

      <h2>7. Segurança</h2>
      <p>Usamos conexão criptografada (HTTPS), controle de acesso por conta e provedores reconhecidos. Nenhum sistema é 100% invulnerável, mas trabalhamos para proteger seus dados e corrigir qualquer problema com rapidez.</p>

      <h2>8. Cookies</h2>
      <p>Usamos apenas cookies e armazenamento necessários para manter você conectado e lembrar preferências do painel. Detalhes na <a href="/cookies" className="font-semibold text-[#0A5CFF] underline">Política de Cookies</a>.</p>

      <h2>9. Mudanças nesta política</h2>
      <p>Podemos atualizar esta política. Quando a mudança for relevante, avisaremos pelo painel ou por e-mail.</p>

      <h2>10. Contato</h2>
      <p>Dúvidas sobre privacidade: <a className="font-semibold text-[#0A5CFF] hover:underline" href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.</p>
    </Pagina>
  );
}
