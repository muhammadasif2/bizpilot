alter table daily_closings enable row level security;
--> statement-breakpoint
create policy tenant on daily_closings
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
revoke delete on daily_closings from bizpilot_app;
