import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { lerFeed } from "./fornecedor-api";
vi.mock("@/lib/tamanhos", () => ({ tamanhoEmPortugues: (t: string) => t }));

const resp = (dados: unknown, paginas = 1, status = 200) =>
  new Response(JSON.stringify(dados), { status, headers: { "content-type": "application/json", "x-wp-totalpages": String(paginas) } });

describe("lerFeed WooCommerce", () => {
  beforeEach(() => { process.env.WOO_TESTE_KEY = "ck_x"; process.env.WOO_TESTE_SECRET = "cs_x"; });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.WOO_TESTE_KEY; delete process.env.WOO_TESTE_SECRET; });

  it("lê produto variável com estoque por tamanho e produto simples", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/products?")) return resp([
        { id: 1, name: "Camisa Flamengo &#8211; 24/25", type: "variable", price: "79.90", categories: [{ name: "Brasileirão" }], images: [{ src: "https://f.com/a.jpg" }] },
        { id: 2, name: "Boné", type: "simple", price: "30", stock_status: "instock", manage_stock: true, stock_quantity: 7 },
      ]);
      if (url.includes("/products/1/variations")) return resp([
        { price: "79.90", manage_stock: true, stock_quantity: 3, attributes: [{ name: "Tamanho", option: "P" }] },
        { price: "79.90", manage_stock: true, stock_quantity: 0, attributes: [{ name: "Tamanho", option: "M" }] },
        { price: "79.90", stock_status: "instock", manage_stock: false, attributes: [{ name: "Tamanho", option: "G" }] },
      ]);
      return resp({}, 1, 404);
    }));
    const f = await lerFeed({ feed_url: "https://forn.com.br/", custos: {}, tipo: "woocommerce", chave_env: "WOO_TESTE" });
    expect(f).toHaveLength(2);
    expect(f[0]).toMatchObject({ id: 1, nome: "Camisa Flamengo - 24/25", categoria: "Brasileirão", custo: 79.9, imagem: "https://f.com/a.jpg" });
    expect(f[0].tamanhos).toEqual({ P: 3, M: 0, G: 5 });
    expect(f.find((x) => x.id === 2)?.tamanhos).toEqual({ Único: 7 });
  });

  it("chave recusada vira erro claro", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => resp({}, 1, 401)));
    await expect(lerFeed({ feed_url: "https://forn.com.br", custos: {}, tipo: "woocommerce", chave_env: "WOO_TESTE" })).rejects.toThrow(/recusou a chave/);
  });

  it("sem chave configurada avisa", async () => {
    delete process.env.WOO_TESTE_KEY;
    await expect(lerFeed({ feed_url: "https://forn.com.br", custos: {}, tipo: "woocommerce", chave_env: "WOO_TESTE" })).rejects.toThrow(/Falta configurar/);
  });
});
