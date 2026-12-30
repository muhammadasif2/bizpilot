alter table customers enable row level security;
--> statement-breakpoint
create policy tenant on customers
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table sales enable row level security;
--> statement-breakpoint
create policy tenant on sales
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table sale_items enable row level security;
--> statement-breakpoint
create policy tenant on sale_items
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table sale_returns enable row level security;
--> statement-breakpoint
create policy tenant on sale_returns
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table sale_return_items enable row level security;
--> statement-breakpoint
create policy tenant on sale_return_items
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
-- Posted bills are never edited or removed; mistakes are returned or voided.
revoke update, delete on sales, sale_items, sale_returns, sale_return_items from bizpilot_app;
