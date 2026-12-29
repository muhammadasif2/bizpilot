-- Row-level security. The app role is not the table owner, so these always apply to it.
-- current_setting(..., true) is null or '' when unset, which matches no rows.

alter table organizations enable row level security;
--> statement-breakpoint
alter table branches enable row level security;
--> statement-breakpoint
alter table roles enable row level security;
--> statement-breakpoint
alter table role_permissions enable row level security;
--> statement-breakpoint
alter table memberships enable row level security;
--> statement-breakpoint
alter table membership_branches enable row level security;
--> statement-breakpoint
alter table audit_logs enable row level security;
--> statement-breakpoint
create policy tenant on branches
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant on roles
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant on role_permissions
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant on membership_branches
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant on memberships
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
-- A signed-in user may see which businesses they belong to, before one is selected.
create policy own_memberships on memberships for select
  using (user_id = nullif(current_setting('app.user_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant on organizations
  using (id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy member_organizations on organizations for select
  using (exists (
    select 1 from memberships m
    where m.organization_id = organizations.id
      and m.user_id = nullif(current_setting('app.user_id', true), '')::uuid
  ));
--> statement-breakpoint
create policy tenant_read on audit_logs for select
  using (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
create policy tenant_append on audit_logs for insert
  with check (organization_id = nullif(current_setting('app.org_id', true), '')::uuid);
--> statement-breakpoint
grant usage on schema public to bizpilot_app;
--> statement-breakpoint
grant select, insert, update, delete on all tables in schema public to bizpilot_app;
--> statement-breakpoint
alter default privileges in schema public grant select, insert, update, delete on tables to bizpilot_app;
--> statement-breakpoint
-- The audit log is append-only for the application.
revoke update, delete on audit_logs from bizpilot_app;
