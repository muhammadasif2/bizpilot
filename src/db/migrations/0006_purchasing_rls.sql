alter table suppliers enable row level security;
--> statement-breakpoint
create policy tenant on suppliers
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchase_orders enable row level security;
--> statement-breakpoint
create policy tenant on purchase_orders
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchase_order_items enable row level security;
--> statement-breakpoint
create policy tenant on purchase_order_items
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchases enable row level security;
--> statement-breakpoint
create policy tenant on purchases
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchase_items enable row level security;
--> statement-breakpoint
create policy tenant on purchase_items
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchase_returns enable row level security;
--> statement-breakpoint
create policy tenant on purchase_returns
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table purchase_return_items enable row level security;
--> statement-breakpoint
create policy tenant on purchase_return_items
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table payments enable row level security;
--> statement-breakpoint
create policy tenant on payments
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table journal_entries enable row level security;
--> statement-breakpoint
create policy tenant on journal_entries
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
alter table journal_lines enable row level security;
--> statement-breakpoint
create policy tenant on journal_lines
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
revoke update, delete on purchases, purchase_items, purchase_returns, purchase_return_items, payments, journal_entries, journal_lines from bizpilot_app;
--> statement-breakpoint
grant update (voided_at) on payments to bizpilot_app;
--> statement-breakpoint
create function check_entry_balanced() returns trigger language plpgsql as $$
begin
  if (select sum(amount) from journal_lines where entry_id = new.entry_id) <> 0 then
    raise exception 'journal entry % does not balance', new.entry_id;
  end if;
  return null;
end $$;
--> statement-breakpoint
create constraint trigger journal_balanced after insert on journal_lines
  deferrable initially deferred for each row execute function check_entry_balanced();
