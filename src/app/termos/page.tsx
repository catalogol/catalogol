import type { Metadata } from "next";
import { PRECO_ANUAL, PRECO_MENSAL } from "../_landing/config";
import { brl } from "@/lib/format";
import { EMAIL_CONTATO, Pagina } from "../_legal/Pagina";

export const metadata: Metadata = { title: "Termos de Serviço | Catalogol", description: "As regras para usar o Catalogol." };

export default function Termos() {
  return (
    <Pagina titulo="Termos de Serviço" atualizado="14 de dezembro de 2026">
      <p>Ao criar uma conta no <b>Catalogol</b> (catalogol.com), você concorda com estes termos. O serviço é oferecido pela <b>Nimbus Midias LTDA</b>. Leia com atenção.</p>

      <h2>1. O que é o Catalogol</h2>
      <p>O Catalogol é uma plataforma para o lojista criar a sua loja online, cadastrar produtos, receber pedidos e vender pelo próprio endereço (seunome.catalogol.com), com painel de gestão.</p>

      <h2>2. Conta e responsabilidades</h2>
      <ul>
        <li>Você deve informar dados verdadeiros e manter a sua senha em segurança. Cada CPF pode ter uma conta.</li>
        <li>Você é responsável por tudo o que acontece na sua conta e pelo conteúdo da sua loja: produtos, preços, fotos, descrições, prazos e entregas.</li>
        <li>A relação de compra e venda é entre você e o seu cliente. Cuidar de atendimento, entrega, trocas, impostos e do cumprimento da lei (inclusive do Código de Defesa do Consumidor) é responsabilidade do lojista.</li>
      </ul>

      <h2>3. Uso proibido</h2>
      <p>Não é permitido usar o Catalogol para vender produtos ilegais ou falsificados que violem direitos de terceiros, aplicar golpes, divulgar conteúdo ilícito ou ofensivo, tentar invadir ou prejudicar o sistema, ou violar direitos de outras pessoas. Podemos suspender ou encerrar contas que descumprirem estas regras.</p>

      <h2>4. Planos, preços e pagamento</h2>
      <ul>
        <li><b>Plano mensal:</b> {brl(PRECO_MENSAL)} por mês. <b>Plano anual:</b> {brl(PRECO_ANUAL)} por ano.</li>
        <li><b>Cartão de crédito:</b> a cobrança é <b>recorrente</b>. Ao pagar com cartão, você autoriza a cobrança automática do valor do plano a cada mês (ou a cada ano, no plano anual) até cancelar.</li>
        <li><b>Pix:</b> o pagamento é avulso e vale pelo período contratado. Não há renovação automática; ao vencer, basta pagar de novo.</li>
        <li>A loja é liberada após a confirmação do pagamento. Se o plano vencer sem renovação, a loja pode ser desativada até a regularização.</li>
        <li>Os valores podem mudar, com aviso prévio. A mudança não afeta o período já pago.</li>
      </ul>

      <h2>5. Cancelamento</h2>
      <p>Você pode cancelar a renovação automática a qualquer momento, direto no painel, em <b>Minha assinatura</b>. Depois de cancelar, a loja continua ativa até o fim do período já pago e não há novas cobranças. Pedidos de reembolso são analisados conforme a lei aplicável, inclusive o direito de arrependimento do Código de Defesa do Consumidor, quando cabível.</p>

      <h2>6. Disponibilidade do serviço</h2>
      <p>Trabalhamos para manter o Catalogol no ar, mas não garantimos funcionamento ininterrupto. Pode haver manutenção, instabilidade de provedores ou eventos fora do nosso controle. Não nos responsabilizamos por lucros cessantes ou por perdas decorrentes de indisponibilidade, na máxima extensão permitida pela lei.</p>

      <h2>7. Propriedade intelectual</h2>
      <p>O Catalogol, a marca e o sistema pertencem à Nimbus Midias LTDA. O conteúdo que você cadastra continua sendo seu, e você nos autoriza a exibi-lo na sua loja e a armazená-lo para prestar o serviço.</p>

      <h2>8. Privacidade</h2>
      <p>O tratamento de dados pessoais segue a nossa <a className="font-semibold text-[#0A5CFF] hover:underline" href="/privacidade">Política de Privacidade</a>.</p>

      <h2>9. Alterações nos termos</h2>
      <p>Podemos atualizar estes termos. Quando a mudança for relevante, avisaremos pelo painel ou por e-mail. Continuar usando o serviço depois do aviso significa que você aceita a nova versão.</p>

      <h2>10. Lei aplicável e contato</h2>
      <p>Estes termos seguem as leis do Brasil. Fica eleito o foro do domicílio do consumidor, quando aplicável, e, nos demais casos, o foro da comarca do Rio de Janeiro/RJ. Dúvidas: <a className="font-semibold text-[#0A5CFF] hover:underline" href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.</p>
    </Pagina>
  );
}
