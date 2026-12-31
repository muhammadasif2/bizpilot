/* The arithmetic of the daily "Shop Summary" sheet. All figures are whole rupees. */

export const NOTES = [5000, 1000, 500, 100, 50, 20, 10, 5, 2, 1] as const;

export type ClosingFigures = {
  factoryBill: number; // F.B
  expenses: { name: string; amount: number }[];
  salePrice: number; // S.P
  purchasePrice: number; // P.P
  previousPending: number; // P.Pending
  pack: number; // paid to the factory
  advance: number; // ADV
  previousCash: number; // P.I, left in the drawer last night
  systemSale: number; // NS SYS
  notes: Partial<Record<`${(typeof NOTES)[number]}`, number>>;
  oldCash: number;
  otherCash: number;
};

export function summarise(f: ClosingFigures) {
  const expense = f.expenses.reduce((total, e) => total + e.amount, 0); // T.B.E
  const afterExpense = f.factoryBill - expense; // T.F.B
  const profit = f.salePrice - f.purchasePrice; // P.T
  const gatta = afterExpense + profit; // GATTA.S
  const payable = gatta + f.previousPending;
  const pending = payable - f.pack;
  const counted =
    NOTES.reduce((total, n) => total + n * (f.notes[`${n}`] ?? 0), 0) + f.oldCash + f.otherCash;
  const totalCash = f.pack + counted; // T.C
  const inHand = totalCash - f.pack; // I.T, always the same as the note count
  const totalSale = totalCash + expense + f.purchasePrice + f.advance; // T.S
  const netSale = totalSale - f.previousCash; // N.S
  return {
    expense,
    afterExpense,
    profit,
    gatta,
    payable,
    pending,
    counted,
    totalCash,
    inHand,
    totalSale,
    netSale,
    difference: netSale - f.systemSale, // positive is excess, negative is short
  };
}
