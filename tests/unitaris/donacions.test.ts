import { describe, expect, it } from "vitest";
import { enllacPaypalValid } from "@/domini/donacions";

describe("enllaç de PayPal", () => {
  it("accepta només URL https de PayPal", () => {
    expect(enllacPaypalValid("https://www.paypal.com/donate/?hosted_button_id=X")).toBe(
      "https://www.paypal.com/donate/?hosted_button_id=X",
    );
    expect(enllacPaypalValid(" https://paypal.me/atles ")).toBe("https://paypal.me/atles");
  });

  it("tracta com a marcador el buit, el text i els hosts aliens", () => {
    for (const valor of [
      undefined,
      "",
      "  ",
      "PENDENT",
      "http://paypal.com/x",
      "https://paypal.com.exemple.org/x",
      "javascript:alert(1)",
    ])
      expect(enllacPaypalValid(valor)).toBeNull();
  });
});

describe("enllaç real de KOSMIK", () => {
  it("es conserva exactament", () => {
    const enllac = "https://www.paypal.com/donate/?hosted_button_id=ZSQYM82JAU95Y";
    expect(enllacPaypalValid(enllac)).toBe(enllac);
  });
});
