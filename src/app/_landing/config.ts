// Por enquanto a mensalidade é paga por Pix e renovada à mão no admin. Quando o checkout automático (Asaas) estiver pronto, ajuste aqui.
export const ASSINAR_HREF = "/entrar?modo=criar";
export const ASSINAR_MENSAL_HREF = "/entrar?modo=criar&plano=mensal";
export const ASSINAR_ANUAL_HREF = "/entrar?modo=criar&plano=anual";
export const DEMO_HREF = "/catalogo/demonstracao";
export const WHATSAPP_SUPORTE = "5521974557572";
export const WHATSAPP_HREF = `https://wa.me/${WHATSAPP_SUPORTE}?text=${encodeURIComponent("Oi! Vim pelo site da Catalogol e tenho uma dúvida.")}`;
export const PRECO_MENSAL = 47;
export const PRECO_ANUAL = 397;

// Pix que recebe as mensalidades (CNPJ da Nimbus Mídias).
export const PIX_CHAVE = "11e735dc-c03e-493d-b0cd-cced8e28ce0c"; // chave aleatória (BTG) da Nimbus Midias LTDA
export const PIX_CHAVE_FORMATADA = "11e735dc-c03e-493d-b0cd-cced8e28ce0c";
export const PIX_FAVORECIDO = "Nimbus Midias LTDA";
export const PIX_CIDADE = "Rio de Janeiro";
