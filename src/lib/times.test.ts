import { describe, expect, it } from "vitest";
import { achaTime, iniciais } from "./times";

describe("achaTime", () => {
  it("acha clubes europeus por nome simples", () => {
    expect(achaTime("Arsenal")?.escudo).toMatch(/^\/escudos\//);
    expect(achaTime("Real Madrid")?.escudo).toBeTruthy();
    expect(achaTime("Barcelona")?.escudo).toBeTruthy();
    expect(achaTime("Manchester City")?.escudo).toBeTruthy();
  });
  it("usa apelidos do importador", () => {
    expect(achaTime("Bayern de Munique")?.escudo).toBeTruthy();
    expect(achaTime("Inter de Milão")?.escudo).toBeTruthy();
    expect(achaTime("PSG")?.escudo).toBeTruthy();
    expect(achaTime("M-U")?.nome).toMatch(/Manchester United/);
  });
  it("seleções vêm com bandeira, em português ou inglês", () => {
    expect(achaTime("Brasil")?.escudo).toBe("/bandeiras/br.svg");
    expect(achaTime("Germany")?.escudo).toBe("/bandeiras/de.svg");
    expect(achaTime("Inglaterra")?.escudo).toBe("/bandeiras/gb-eng.svg");
  });
  it("clubes brasileiros ficam no Brasileirão, sem escudo ainda", () => {
    const t = achaTime("São Paulo");
    expect(t?.liga).toBe("Brasileirão");
    expect(t?.escudo).toBeNull();
    expect(achaTime("Vasco da Gama")?.liga).toBe("Brasileirão");
  });
  it("não chuta time desconhecido", () => {
    expect(achaTime("Clube Inventado Zzz")).toBeNull();
    expect(achaTime(null)).toBeNull();
  });
});

describe("iniciais", () => {
  it("gera iniciais curtas", () => {
    expect(iniciais("Vasco da Gama")).toBe("VG");
    expect(iniciais("Santos")).toBe("SAN");
  });
});
