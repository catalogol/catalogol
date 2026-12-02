import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { ehFotoDeProduto } from "./foto-valida";

const cor = (r: number, g: number, b: number) =>
  sharp({ create: { width: 200, height: 200, channels: 3, background: { r, g, b } } }).jpeg().toBuffer();

describe("ehFotoDeProduto", () => {
  it("fundo branco liso (tabela de medidas) não é foto do produto", async () => {
    expect(await ehFotoDeProduto(await cor(255, 255, 255))).toBe(false);
  });
  it("foto escura ou colorida é do produto", async () => {
    expect(await ehFotoDeProduto(await cor(30, 30, 30))).toBe(true);
    expect(await ehFotoDeProduto(await cor(200, 40, 40))).toBe(true);
  });
  it("arquivo ilegível é mantido", async () => {
    expect(await ehFotoDeProduto(Buffer.from("nada"))).toBe(true);
  });
});
