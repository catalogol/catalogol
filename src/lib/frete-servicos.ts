export type Provedor = "superfrete" | "melhorenvio";

export const PROVEDORES: Record<Provedor, { nome: string; site: string; resumo: string }> = {
  superfrete: { nome: "SuperFrete", site: "https://web.superfrete.com", resumo: "PAC, SEDEX, Jadlog, Loggi e J&T. Interface simples e app no celular." },
  melhorenvio: { nome: "Melhor Envio", site: "https://melhorenvio.com.br", resumo: "Correios, Jadlog, Loggi e J&T. Descontos nas etiquetas e carteira digital." },
};

// SuperFrete: código do serviço.
export const SERVICOS_FRETE: { id: string; nome: string }[] = [
  { id: "1", nome: "PAC" },
  { id: "2", nome: "SEDEX" },
  { id: "3", nome: "Jadlog" },
  { id: "31", nome: "Loggi" },
  { id: "33", nome: "J&T Express" },
];

// Melhor Envio: filtramos pela transportadora (o nome vem na resposta da cotação).
export const SERVICOS_ME: { id: string; nome: string; empresa: string }[] = [
  { id: "correios", nome: "Correios (PAC e SEDEX)", empresa: "correios" },
  { id: "jadlog", nome: "Jadlog", empresa: "jadlog" },
  { id: "loggi", nome: "Loggi", empresa: "loggi" },
  { id: "jt", nome: "J&T Express", empresa: "j&t" },
];

export const servicosDe = (p: Provedor) => (p === "melhorenvio" ? SERVICOS_ME : SERVICOS_FRETE);
