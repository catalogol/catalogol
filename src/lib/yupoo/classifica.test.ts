import { describe, expect, it } from "vitest";
import { ehArtigoEsportivo } from "./classifica";

describe("ehArtigoEsportivo", () => {
  it("camisas e kits de time são esportivos", () => {
    expect(ehArtigoEsportivo("Vasco da Gama 26/27 Third Away Jersey S-4XL")).toBe(true);
    expect(ehArtigoEsportivo("Brazil 1998 Retro Home Jersey")).toBe(true);
    expect(ehArtigoEsportivo("Lakers Basketball Jersey")).toBe(true);
    expect(ehArtigoEsportivo("PSG 25/26 Training Jacket")).toBe(true);
    expect(ehArtigoEsportivo("Barcelona 26/27 Third Away Shorts S-4XL")).toBe(true);
    expect(ehArtigoEsportivo("Flamengo 26/27 Home")).toBe(true);
  });
  it("agasalhos de marca entram", () => {
    expect(ehArtigoEsportivo("NK 26/27 Royal Blue Full-Zip Hooded Windbreaker Jacket S–3XL")).toBe(true);
  });
  it("roupas casuais não são", () => {
    expect(ehArtigoEsportivo("NK Dark Grey Cargo Sports Shorts")).toBe(false);
    expect(ehArtigoEsportivo("JB Royal Blue And White Mesh Basketball Shorts")).toBe(false);
    expect(ehArtigoEsportivo("NK Grey Lightweight Athletic Treino")).toBe(false);
    expect(ehArtigoEsportivo("Black Oversized Hoodie")).toBe(false);
    expect(ehArtigoEsportivo("NK Dark Gray Performance Training Shorts M-3XL")).toBe(false);
    expect(ehArtigoEsportivo("AD 26/27 White Casual T-Shirt S-4XL")).toBe(false);
  });
});
