import { describe, expect, it } from "vitest";
import { summarise, type ClosingFigures } from "./domain";

// The shop's own handwritten sheet of 29-12-2026.
export const SHEET: ClosingFigures = {
  factoryBill: 168447,
  expenses: [2400, 600, 9181, 340, 800, 100, 1140, 40, 137].map((amount) => ({
    name: "x",
    amount,
  })),
  salePrice: 70060,
  purchasePrice: 46719,
  previousPending: 87879,
  pack: 114550,
  advance: 0,
  previousCash: 8245,
  systemSale: 180393,
  notes: { "500": 2, "100": 40, "50": 28, "10": 8 },
  oldCash: 1590,
  otherCash: 5055,
};

describe("summarise", () => {
  it("matches the handwritten sheet", () => {
    expect(summarise(SHEET)).toEqual({
      expense: 14738,
      afterExpense: 153709,
      profit: 23341,
      gatta: 177050,
      payable: 264929,
      pending: 150379,
      counted: 13125,
      totalCash: 127675,
      inHand: 13125,
      totalSale: 189132,
      netSale: 180887,
      difference: 494,
    });
  });

  it("adds advance to the sale and reports a short drawer", () => {
    const result = summarise({ ...SHEET, advance: 1000, oldCash: 1500, systemSale: 182000 });
    expect(result.totalCash).toBe(127585);
    expect(result.netSale).toBe(181797);
    expect(result.difference).toBe(-203);
  });
});
