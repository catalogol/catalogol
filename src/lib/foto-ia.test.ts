import { describe, expect, it } from "vitest";
import { descricaoPadrao, interpretaResposta, produtoDaLeitura } from "./foto-ia";

describe("cadastro por foto", () => {
  it("lê o JSON mesmo com texto em volta e valores fora da lista", () => {
    const l = interpretaResposta('Claro! ```json\n{"eh_camisa":true,"time":"Vasco da Gama","temporada":"26/27","modelo":"third","categoria":"Torcedor","manga_longa":false,"confianca":0.9}\n```');
    expect(l).toMatchObject({ ehCamisa: true, time: "Vasco da Gama", temporada: "26/27", modelo: "Third", categoria: "Torcedor", confianca: 0.9 });
    expect(interpretaResposta('{"eh_camisa":true,"time":"null","modelo":"xpto","confianca":7}')).toMatchObject({ time: null, modelo: null, confianca: 1 });
    expect(() => interpretaResposta("sem json")).toThrow();
  });
  it("monta o nome no padrão do importador", () => {
    const p = produtoDaLeitura({ ehCamisa: true, time: "Vasco da Gama", temporada: "26/27", modelo: "Third", categoria: "Torcedor", mangaLonga: false, confianca: 0.9 });
    expect(p.nome).toBe("Vasco da Gama Third 26/27");
    expect(p.categoria).toBe("Torcedor");
    expect(p.identificada).toBe(true);
    const r = produtoDaLeitura({ ehCamisa: true, time: "Flamengo", temporada: "1981", modelo: null, categoria: "Retrô", mangaLonga: false, confianca: 0.8 });
    expect(r.nome).toContain("Retrô");
    expect(r.categoria).toBe("Retrô");
  });
  it("marca como não identificada quando falta o time ou a confiança é baixa", () => {
    expect(produtoDaLeitura({ ehCamisa: true, time: null, temporada: null, modelo: null, categoria: null, mangaLonga: false, confianca: 0.9 })).toMatchObject({ nome: "Camisa sem identificação", identificada: false });
    expect(produtoDaLeitura({ ehCamisa: true, time: "Santos", temporada: null, modelo: "Home", categoria: "Torcedor", mangaLonga: false, confianca: 0.3 }).identificada).toBe(false);
  });
  it("aplica a descrição padrão", () => {
    expect(descricaoPadrao(null, { nome: "Santos Home 25/26", time: "Santos", temporada: "25/26" })).toContain("Santos Home 25/26.");
    expect(descricaoPadrao("Camisa do {time}, temporada {temporada}.", { nome: "x", time: "Santos", temporada: null })).toBe("Camisa do Santos, temporada .");
  });
});
