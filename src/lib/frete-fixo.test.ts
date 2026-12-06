import { describe, expect, it } from "vitest";
import { opcaoFixa, ufDoCep, type ConfigFixo } from "./frete-fixo";

const base: ConfigFixo = { ativo: true, nome: "Frete fixo", modo: "brasil", valor_unico: 30, prazo_unico: 7, regioes: {}, estados: {}, gratis_acima: null };

describe("frete fixo", () => {
  it("acha o estado pelo CEP", () => {
    expect(ufDoCep("01310-100")).toBe("SP");
    expect(ufDoCep("22041-001")).toBe("RJ");
    expect(ufDoCep("69900-000")).toBe("AC");
    expect(ufDoCep("90010-000")).toBe("RS");
  });
  it("valor único e frete grátis acima", () => {
    expect(opcaoFixa(base, "01310100", 100)?.preco).toBe(30);
    expect(opcaoFixa({ ...base, gratis_acima: 200 }, "01310100", 250)?.preco).toBe(0);
  });
  it("por região, com estado sobrescrevendo e estado bloqueado", () => {
    const c: ConfigFixo = { ...base, modo: "regioes", regioes: { sudeste: { ativo: true, valor: 20, prazo: 3 }, norte: { ativo: false, valor: 50 } }, estados: { RJ: { ativo: true, valor: 15 }, MG: { ativo: false } } };
    expect(opcaoFixa(c, "01310100", 0)).toMatchObject({ preco: 20, prazo: 3 });
    expect(opcaoFixa(c, "22041001", 0)?.preco).toBe(15);
    expect(opcaoFixa(c, "30130000", 0)).toBeNull();
    expect(opcaoFixa(c, "69900000", 0)).toBeNull();
    expect(opcaoFixa(c, "90010000", 0)).toBeNull();
  });
});
