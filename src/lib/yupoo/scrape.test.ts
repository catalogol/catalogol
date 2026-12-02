import { describe, expect, it } from "vitest";
import { extraiFotos } from "./scrape";

const html = (capa: string) => `<html><head><meta property="og:image" content="https://photo.yupoo.com/1/${capa}/medium.jpg"></head><body>
<h1 class="showalbumheader__gallerytitle">Vasco da Gama 26/27 Third Away Jersey S-4XL</h1>
<div class="showalbum__children"><img data-origin-src="//photo.yupoo.com/1/AAA/aaa111.jpg"></div>
<div class="showalbum__children"><img src="//photo.yupoo.com/1/AAA/medium.jpg"></div>
<div class="showalbum__children"><img data-origin-src="//photo.yupoo.com/1/BBB/bbb222.jpg"></div>
<div class="showalbum__children"><img src="//photo.yupoo.com/1/BBB/medium.jpg"></div>
</body></html>`;

describe("extraiFotos", () => {
  it("coloca a capa (frente) primeiro e remove miniaturas repetidas", () => {
    const r = extraiFotos(html("BBB"), "https://x.yupoo.com");
    expect(r.fotos).toEqual(["https://photo.yupoo.com/1/BBB/bbb222.jpg", "https://photo.yupoo.com/1/AAA/aaa111.jpg"]);
  });
  it("mantém a ordem quando a capa já é a primeira", () => {
    const r = extraiFotos(html("AAA"), "https://x.yupoo.com");
    expect(r.fotos[0]).toContain("/AAA/aaa111.jpg");
    expect(r.fotos).toHaveLength(2);
  });
  it("usa a capa da lista quando a página não tem og:image", () => {
    const semOg = html("AAA").replace(/<meta[^>]+>/, "");
    const r = extraiFotos(semOg, "https://x.yupoo.com", "https://photo.yupoo.com/1/BBB/small.jpg");
    expect(r.fotos[0]).toContain("/BBB/bbb222.jpg");
    expect(r.capaAchada).toBe(true);
  });
  it("avisa quando não acha a capa", () => {
    const semOg = html("AAA").replace(/<meta[^>]+>/, "");
    expect(extraiFotos(semOg, "https://x.yupoo.com").capaAchada).toBe(false);
  });
  it("lê o título", () => {
    expect(extraiFotos(html("AAA"), "https://x.yupoo.com").titulo).toContain("Vasco da Gama");
  });
});
