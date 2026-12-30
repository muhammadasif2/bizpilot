import { describe, expect, it } from "vitest";
import { saleTotals, whatsappLink } from "./domain";

describe("saleTotals", () => {
  it("taxes what is left after the discount", () => {
    const t = saleTotals([{ quantity: "2.5", unitPrice: "100" }], 50, 10);
    expect([t.subtotal, t.tax, t.total].map(Number)).toEqual([250, 20, 220]);
  });
  it("never discounts below zero", () => {
    expect(Number(saleTotals([{ quantity: 1, unitPrice: 10 }], 99).total)).toBe(0);
  });
});

describe("whatsappLink", () => {
  it("turns a local number into an international one", () => {
    expect(whatsappLink("0300-1234567", "Hi there")).toBe(
      "https://wa.me/923001234567?text=Hi%20there",
    );
    expect(whatsappLink("+92 300 1234567", "a")).toBe("https://wa.me/923001234567?text=a");
  });
  it("gives nothing for a missing or short number", () => {
    expect(whatsappLink(null, "a")).toBeNull();
    expect(whatsappLink("12345", "a")).toBeNull();
  });
});
