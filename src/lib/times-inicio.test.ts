import { describe, expect, it } from "vitest";
import { timeNoInicio } from "./times";

describe("timeNoInicio", () => {
  it("acha o time pelo começo do nome do produto", () => {
    const casos: [string, string][] = [
      ["Borussia Dortmund Visitante 26-27", "Borussia Dortmund"],
      ["Paris Saint Germain Pré-Jogo 26-27", "Paris Saint Germain"],
      ["Real Betis Casa 26-27 Jogador", "Real Betis"],
      ["Vasco Visitante 26-27", "Vasco"],
      ["Brasil Retrô 2002", "Brasil"],
    ];
    for (const [nome, time] of casos) expect(timeNoInicio(nome)?.nome ?? null, nome).toContain(time.split(" ")[0]);
  });
  it("devolve null quando não reconhece", () => {
    expect(timeNoInicio("Caixa Misteriosa")).toBeNull();
    expect(timeNoInicio("")).toBeNull();
  });
});
