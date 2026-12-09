import { describe, expect, it } from "vitest";
import { leCsvProdutos } from "./produtos";

describe("CSV com opção de personalização", () => {
  it("não mistura personalização com tamanho", () => {
    const csv = [
      "Handle,Title,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant Price",
      "bahia,Camisa Bahia,Tamanho,P,Personalização,NÃO PERSONALIZAR,249.90",
      "bahia,,,P,,PERSONALIZAR,269.90",
      "bahia,,,M,,Personalizar,269.90",
    ].join("\n");
    const [p] = leCsvProdutos(csv).produtos;
    expect(p.tamanhos).toBe("P,M");
    expect(p.preco).toBe(249.9);
  });
});
