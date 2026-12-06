import { describe, expect, it } from "vitest";
import { leCsvProdutos, precoDe } from "./produtos";

describe("csv", () => {
  it("shopify agrupa variantes e fotos", () => {
    const csv = `Handle,Title,Type,Tags,Option1 Name,Option1 Value,Variant Price,Variant Compare At Price,Image Src,Image Position,Status
flamengo-26,"Flamengo 26/27 Home Torcedor",Camisa,,Tamanho,M,149.90,199.90,https://x.com/a.jpg,1,active
flamengo-26,,,,Tamanho,G,149.90,,https://x.com/b.jpg,2,
flamengo-26,,,,Tamanho,P,149.90,,,,`;
    const r = leCsvProdutos(csv);
    expect(r.plataforma).toBe("shopify");
    expect(r.produtos).toHaveLength(1);
    const p = r.produtos[0];
    expect(p.tamanhos).toBe("P,M,G");
    expect(p.preco).toBe(149.9);
    expect(p.precoAntigo).toBe(199.9);
    expect(p.fotos).toEqual(["https://x.com/a.jpg", "https://x.com/b.jpg"]);
  });
  it("nuvemshop usa preço promocional", () => {
    const csv = `Identificador de URL;Nome;Categorias;Nome da propriedade 1;Valor da propriedade 1;Preço;Preço promocional;URL da imagem;Mostrar na loja
camisa-1;Palmeiras 26/27 Away;Camisas;Tamanho;M;"R$ 189,90";159,90;https://x.com/1.jpg;Sim
camisa-1;;;Tamanho;G;189,90;159,90;;`;
    const r = leCsvProdutos(csv);
    expect(r.plataforma).toBe("nuvemshop");
    expect(r.produtos[0].preco).toBe(159.9);
    expect(r.produtos[0].precoAntigo).toBe(189.9);
    expect(r.produtos[0].tamanhos).toBe("M,G");
  });
  it("preço", () => {
    expect(precoDe("1.299,90")).toBe(1299.9);
    expect(precoDe("1,299.90")).toBe(1299.9);
    expect(precoDe("")).toBeNull();
  });
});

describe("categoria em português", () => {
  it("reconhece infantil", () => {
    const csv = `Handle,Title,Type,Variant Price,Image Src\nk1,Kit Infantil Corinthians Nike I 2026/27,Kit Infantil Corinthians Nike I 2026/27,219.9,https://x.com/a.jpg`;
    expect(leCsvProdutos(csv).produtos[0].categoria).toBe("Infantil");
  });
});
