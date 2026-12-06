import { describe, expect, it } from "vitest";
import { ehRaiz, normalizaDominio } from "./dominio";

describe("dominio", () => {
  it("normaliza", () => {
    expect(normalizaDominio("https://WWW.MinhaLoja.com.br/")).toBe("www.minhaloja.com.br");
    expect(normalizaDominio("minhaloja.com")).toBe("minhaloja.com");
  });
  it("recusa inválidos e reservados", () => {
    expect(normalizaDominio("catalogol.com")).toBeNull();
    expect(normalizaDominio("loja.catalogol.com")).toBeNull();
    expect(normalizaDominio("x.vercel.app")).toBeNull();
    expect(normalizaDominio("sem ponto")).toBeNull();
    expect(normalizaDominio("localhost")).toBeNull();
  });
  it("raiz x subdomínio", () => {
    expect(ehRaiz("minhaloja.com.br")).toBe(true);
    expect(ehRaiz("minhaloja.com")).toBe(true);
    expect(ehRaiz("www.minhaloja.com.br")).toBe(false);
    expect(ehRaiz("loja.minhaloja.com")).toBe(false);
  });
});
