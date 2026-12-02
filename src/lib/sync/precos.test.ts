import { describe, expect, it } from "vitest";
import { precosPorCategoria, remocaoSegura } from "./precos";

describe("precosPorCategoria", () => {
  it("usa o preço mais comum de cada categoria", () => {
    const m = precosPorCategoria([
      { categoria: "Torcedor", preco: 129.9, preco_antigo: 189.9 },
      { categoria: "Torcedor", preco: 129.9, preco_antigo: 189.9 },
      { categoria: "Torcedor", preco: 99.9, preco_antigo: null },
      { categoria: "Retrô", preco: 149.9, preco_antigo: null },
      { categoria: "Retrô", preco: null, preco_antigo: null },
      { categoria: null, preco: 10, preco_antigo: null },
    ]);
    expect(m.get("Torcedor")).toEqual({ preco: 129.9, preco_antigo: 189.9 });
    expect(m.get("Retrô")).toEqual({ preco: 149.9, preco_antigo: null });
    expect(m.size).toBe(2);
  });
});

describe("remocaoSegura", () => {
  it("aceita poucas remoções e barra sumiço em massa", () => {
    expect(remocaoSegura(5, 400)).toBe(true);
    expect(remocaoSegura(120, 400)).toBe(true);
    expect(remocaoSegura(121, 400)).toBe(false);
    expect(remocaoSegura(20, 40)).toBe(true);
    expect(remocaoSegura(21, 40)).toBe(false);
    expect(remocaoSegura(25, 60)).toBe(false);
  });
});
