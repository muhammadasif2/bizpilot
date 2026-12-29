import { describe, expect, it } from "vitest";
import { assertPermission, ForbiddenError, PERMISSIONS, SYSTEM_ROLES } from "./permissions";

describe("system roles", () => {
  it("gives the owner every permission", () => {
    expect(SYSTEM_ROLES.Owner).toEqual(PERMISSIONS);
  });

  it("keeps money and settings away from cashiers", () => {
    const cashier = new Set<string>(SYSTEM_ROLES.Cashier);
    expect(() => assertPermission(cashier, "sales.create")).not.toThrow();
    expect(() => assertPermission(cashier, "finance.view")).toThrow(ForbiddenError);
    expect(() => assertPermission(cashier, "organization.manage")).toThrow(ForbiddenError);
  });

  it("lets only the owner manage billing", () => {
    expect(SYSTEM_ROLES.Admin).not.toContain("billing.manage");
    expect(SYSTEM_ROLES.Manager).not.toContain("billing.manage");
  });
});
