import { describe, expect, it } from "vitest";
import { parseTitulo } from "./parse-title";

describe("parseTitulo", () => {
  it("terceira camisa de clube brasileiro", () => {
    const r = parseTitulo("Vasco da Gama 26/27 Third Away Jersey S-4XL");
    expect(r.time).toBe("Vasco da Gama");
    expect(r.temporada).toBe("26/27");
    expect(r.modelo).toBe("Third");
    expect(r.tamanhos).toBe("S-4XL");
    expect(r.categoria).toBe("Torcedor");
    expect(r.nome).toBe("Vasco da Gama Third 26/27");
  });

  it("treino com nome acentuado", () => {
    const r = parseTitulo("Sao Paulo 26/27 Yellow Training Jersey S-4XL");
    expect(r.time).toBe("São Paulo");
    expect(r.modelo).toBe("Treino");
    expect(r.categoria).toBe("Treino");
  });

  it("retrô com ano", () => {
    const r = parseTitulo("Retro 1998 Brazil Home Jersey S-XXL");
    expect(r.categoria).toBe("Retrô");
    expect(r.temporada).toBe("1998");
    expect(r.modelo).toBe("Home");
    expect(r.tamanhos).toBe("S-XXL");
  });

  it("versão jogador e manga longa", () => {
    const r = parseTitulo("Palmeiras 26/27 Home Player Version Long Sleeve Jersey S-4XL");
    expect(r.categoria).toBe("Jogador");
    expect(r.nome).toContain("Manga longa");
    expect(r.nome).toContain("Versão jogador");
  });

  it("não quebra com título sem padrão", () => {
    const r = parseTitulo("Camisa especial");
    expect(r.nome.length).toBeGreaterThan(0);
    expect(r.categoria).toBe("Torcedor");
  });
});

describe("parseTitulo (nomes em inglês)", () => {
  it("temporada sem barra e conjunto de agasalho", () => {
    const r = parseTitulo("2627 FC Barcelona / Barça Training Suit Hooded Jacket Set");
    expect(r.temporada).toBe("26/27");
    expect(r.time).toBe("Barcelona");
    expect(r.categoria).toBe("Agasalho");
    expect(r.nome).not.toMatch(/Training|Suit|Jacket|2627/);
  });
  it("Internazionale vira Inter de Milão", () => {
    expect(parseTitulo("2627 F.C. Internazionale Milano Training Suit Hooded Jacket Set").time).toBe("Inter de Milão");
  });
});
