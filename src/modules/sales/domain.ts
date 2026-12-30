import Decimal from "decimal.js";

/** Bill totals. Tax is charged on what is left after the discount. */
export function saleTotals(
  items: { quantity: Decimal.Value; unitPrice: Decimal.Value }[],
  discount: Decimal.Value = 0,
  taxRate: Decimal.Value = 0,
) {
  const subtotal = items.reduce(
    (a, i) => a.plus(new Decimal(i.quantity).times(i.unitPrice).toDecimalPlaces(2)),
    new Decimal(0),
  );
  const off = Decimal.min(discount, subtotal);
  const net = subtotal.minus(off);
  const tax = net.times(taxRate).dividedBy(100).toDecimalPlaces(2);
  return { subtotal, discount: off, tax, total: net.plus(tax) };
}

/** A wa.me link that opens WhatsApp with the message ready; the shopkeeper presses send. */
export function whatsappLink(phone: string | null | undefined, text: string) {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = `92${digits.slice(1)}`; // Pakistani local format
  if (digits.length < 11) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
