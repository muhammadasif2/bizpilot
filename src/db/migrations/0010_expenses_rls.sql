alter table expenses enable row level security;
--> statement-breakpoint
create policy tenant on expenses
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
revoke update, delete on expenses from bizpilot_app;
--> statement-breakpoint
grant update (voided_at) on expenses to bizpilot_app;
