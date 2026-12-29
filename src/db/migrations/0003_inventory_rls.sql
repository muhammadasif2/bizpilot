alter table categories enable row level security;
--> statement-breakpoint
create policy tenant on categories
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table brands enable row level security;
--> statement-breakpoint
create policy tenant on brands
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table units enable row level security;
--> statement-breakpoint
create policy tenant on units
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table products enable row level security;
--> statement-breakpoint
create policy tenant on products
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table product_variants enable row level security;
--> statement-breakpoint
create policy tenant on product_variants
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table product_images enable row level security;
--> statement-breakpoint
create policy tenant on product_images
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table inventory_balances enable row level security;
--> statement-breakpoint
create policy tenant on inventory_balances
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table stock_movements enable row level security;
--> statement-breakpoint
create policy tenant_read on stock_movements for select using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant_append on stock_movements for insert with check (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
revoke update, delete on stock_movements from bizpilot_app;
