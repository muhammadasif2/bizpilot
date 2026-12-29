import Decimal from "decimal.js";

export type MovementType = "opening" | "in" | "out" | "count";
export type Balance = { quantity: string; averageCost: string };

/**
 * New balance after a movement, using moving weighted average cost.
 * For "count", `quantity` is what was physically counted, not the change.
 */
export function applyMovement(
  balance: Balance,
  movement: { type: MovementType; quantity: string; unitCost?: string },
) {
  const current = new Decimal(balance.quantity);
  const average = new Decimal(balance.averageCost);
  const amount = new Decimal(movement.quantity);

  const delta =
    movement.type === "count"
      ? amount.minus(current)
      : movement.type === "out"
        ? amount.negated()
        : amount;
  const quantity = current.plus(delta);

  const receiving = movement.type === "in" || movement.type === "opening";
  const unitCost = receiving && movement.unitCost ? new Decimal(movement.unitCost) : average;
  const averageCost =
    receiving && quantity.gt(0)
      ? current.times(average).plus(amount.times(unitCost)).div(quantity)
      : average;

  return {
    quantity: quantity.toFixed(4),
    averageCost: averageCost.toFixed(4),
    delta: delta.toFixed(4),
    unitCost: unitCost.toFixed(4),
    negative: quantity.lt(0),
  };
}

export type StockStatus = "in" | "low" | "out";

export function stockStatus(quantity: string, minStock: string): StockStatus {
  const q = new Decimal(quantity);
  if (q.lte(0)) return "out";
  return q.lte(minStock) ? "low" : "in";
}
