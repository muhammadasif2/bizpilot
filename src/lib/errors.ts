/** An expected failure. `code` is translated for the user (messages: errors.<code>). */
export class AppError extends Error {
  constructor(
    public code:
      | "NOT_FOUND"
      | "INSUFFICIENT_STOCK"
      | "HAS_STOCK"
      | "DUPLICATE"
      | "IN_USE"
      | "BAD_FILE"
      | "HAS_BALANCE"
      | "OVER_QUANTITY"
      | "NOT_ALLOWED"
      | "CUSTOMER_REQUIRED"
      | "CREDIT_LIMIT"
      | "PRICE_LOCKED"
      | "LICENSE_EXPIRED"
      | "BAD_KEY",
    public row?: number,
  ) {
    super(code);
    this.name = "AppError";
  }
}

export function isUniqueViolation(error: unknown) {
  const e = error as { code?: string; cause?: { code?: string } };
  return (e?.cause?.code ?? e?.code) === "23505";
}
