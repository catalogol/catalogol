export const MOTIVOS = ["Dúvida sobre o painel", "Problema com produtos ou importação", "Problema na aparência da loja", "Pagamento e plano", "Sugestão ou elogio", "Outro assunto"];
export type Chamado = { id: string; numero: number; motivo: string; status: "aguardando_equipe" | "aguardando_lojista" | "resolvido"; atualizado_em: string };

export const SELO_STATUS = {
  aguardando_equipe: { cor: "amarelo", rotulo: "Aguardando a equipe" },
  aguardando_lojista: { cor: "azul", rotulo: "Respondido, aguardando você" },
  resolvido: { cor: "verde", rotulo: "Resolvido" },
} as const;
