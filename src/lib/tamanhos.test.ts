import { describe, expect, it } from "vitest";
import { expandeTamanhos } from "./tamanhos";

describe("expandeTamanhos", () => {
  it("S-4XL", () => expect(expandeTamanhos("S-4XL")).toEqual(["S", "M", "L", "XL", "XXL", "3XL", "4XL"]));
  it("S-XXL", () => expect(expandeTamanhos("S-XXL")).toEqual(["S", "M", "L", "XL", "XXL"]));
  it("infantil numérico", () => expect(expandeTamanhos("16-22")).toEqual(["16", "18", "20", "22"]));
  it("sem faixa", () => expect(expandeTamanhos(null)).toEqual(["P", "M", "G", "GG"]));
  it("lista separada por vírgula", () => expect(expandeTamanhos("P, M, G, GG")).toEqual(["P", "M", "G", "GG"]));
});
