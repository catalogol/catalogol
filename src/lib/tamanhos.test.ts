import { describe, expect, it } from "vitest";
import { expandeTamanhos, sugereTamanho } from "./tamanhos";

describe("expandeTamanhos", () => {
  it("S-4XL", () => expect(expandeTamanhos("S-4XL")).toEqual(["P", "M", "G", "GG", "2GG", "3G", "4G"]));
  it("S-XXL", () => expect(expandeTamanhos("S-XXL")).toEqual(["P", "M", "G", "GG", "2GG"]));
  it("infantil numérico", () => expect(expandeTamanhos("16-22")).toEqual(["16", "18", "20", "22"]));
  it("sem faixa", () => expect(expandeTamanhos(null)).toEqual(["P", "M", "G", "GG"]));
  it("lista separada por vírgula", () => expect(expandeTamanhos("P, M, G, GG")).toEqual(["P", "M", "G", "GG"]));
});

describe("sugereTamanho", () => {
  const pt = ["P", "M", "G", "GG", "2GG", "4G"];
  it("62kg/171cm vira M", () => expect(sugereTamanho(pt, 62, 171)).toBe("M"));
  it("faixa S-4XL já vem em português", () => expect(sugereTamanho(expandeTamanhos("S-4XL"), 80, 175)).toBe("G"));
  it("altura alta sobe um tamanho", () => expect(sugereTamanho(pt, 62, 190)).toBe("G"));
  it("peso inválido não sugere", () => expect(sugereTamanho(pt, 10)).toBeNull());
  it("traduz lista em inglês", () => expect(expandeTamanhos("S, M, L, XL, XXL, 3XL, 4XL")).toEqual(["P", "M", "G", "GG", "2GG", "3G", "4G"]));
  it("aceita travessão longo na faixa", () => {
    expect(expandeTamanhos("S–3XL")).toEqual(["P", "M", "G", "GG", "2GG", "3G"]);
  });
});
