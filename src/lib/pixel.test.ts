import { describe, expect, it } from "vitest";
import { erroDoCampo, lerPixels } from "./pixel";

describe("pixels da loja", () => {
  it("aceita IDs válidos e ignora o que está fora do formato", () => {
    expect(lerPixels({ meta: " 123456789012345 ", ga4: "g-abc123xyz4", gtm: "GTM-ABC1234", ads: "AW-123456789", tiktok: "C4ABCDEF1234567890" })).toEqual({
      meta: "123456789012345",
      ga4: "G-ABC123XYZ4",
      gtm: "GTM-ABC1234",
      ads: "AW-123456789",
      tiktok: "C4ABCDEF1234567890",
    });
    expect(lerPixels({ meta: "<script>alert(1)</script>", ga4: "'); evil('", tiktok: "abc" })).toEqual({});
    expect(lerPixels(null)).toEqual({});
  });
  it("valida o que o lojista digita", () => {
    expect(erroDoCampo("meta", "")).toBeNull();
    expect(erroDoCampo("meta", "12345")).toMatch(/números/);
    expect(erroDoCampo("ga4", "G-ABC123XYZ4")).toBeNull();
  });
});
