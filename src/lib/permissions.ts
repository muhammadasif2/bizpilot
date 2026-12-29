export const PERMISSIONS = [
  "dashboard.view",
  "finance.view",
  "products.view",
  "products.manage",
  "inventory.manage",
  "purchases.manage",
  "sales.create",
  "expenses.manage",
  "reports.view",
  "staff.manage",
  "organization.manage",
  "billing.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES = {
  Owner: PERMISSIONS,
  Admin: PERMISSIONS.filter((p) => p !== "billing.manage"),
  Manager: PERMISSIONS.filter(
    (p) => !["staff.manage", "organization.manage", "billing.manage"].includes(p),
  ),
  Cashier: ["dashboard.view", "products.view", "sales.create"],
  "Inventory manager": [
    "dashboard.view",
    "products.view",
    "products.manage",
    "inventory.manage",
    "purchases.manage",
  ],
} satisfies Record<string, readonly Permission[]>;

export class ForbiddenError extends Error {
  constructor(permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
  }
}

export function assertPermission(granted: ReadonlySet<string>, permission: Permission) {
  if (!granted.has(permission)) throw new ForbiddenError(permission);
}
