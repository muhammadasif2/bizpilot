import { describe, expect, it } from "vitest";
import { applyMovement, stockStatus } from "./domain";

const empty = { quantity: "0", averageCost: "0" };
const ten = { quantity: "10", averageCost: "100" };

describe("applyMovement", () => {
  it("takes the cost of the first receipt", () => {
    const after = applyMovement(empty, { type: "in", quantity: "10", unitCost: "100" });
    expect(after).toMatchObject({ quantity: "10.0000", averageCost: "100.0000" });
  });

  it("averages cost by quantity", () => {
    const after = applyMovement(ten, { type: "in", quantity: "30", unitCost: "120" });
    expect(after.averageCost).toBe("115.0000");
  });

  it("keeps the average when stock goes out", () => {
    const after = applyMovement(ten, { type: "out", quantity: "4" });
    expect(after).toMatchObject({ quantity: "6.0000", averageCost: "100.0000", delta: "-4.0000" });
  });

  it("records the difference for a stock count", () => {
    const after = applyMovement(ten, { type: "count", quantity: "7" });
    expect(after).toMatchObject({ quantity: "7.0000", delta: "-3.0000" });
  });

  it("flags going below zero", () => {
    expect(applyMovement(empty, { type: "out", quantity: "1" }).negative).toBe(true);
  });

  it("adds decimals exactly", () => {
    const point = { quantity: "0.1", averageCost: "0" };
    expect(applyMovement(point, { type: "in", quantity: "0.2" }).quantity).toBe("0.3000");
  });
});

describe("stockStatus", () => {
  it("separates out, low and in stock", () => {
    expect(stockStatus("0", "5")).toBe("out");
    expect(stockStatus("5", "5")).toBe("low");
    expect(stockStatus("6", "5")).toBe("in");
  });
});
