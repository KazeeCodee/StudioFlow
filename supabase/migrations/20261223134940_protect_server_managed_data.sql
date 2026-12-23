-- The application writes through the server's Postgres connection. The Data API
-- must not bypass booking, payment reconciliation or audit transactions.
revoke update (full_name, phone, updated_at) on public.profiles from authenticated;
revoke insert, update, delete on public.members, public.member_plans, public.plans,
  public.spaces, public.space_availability_rules, public.space_blocks,
  public.renewals, public.system_settings from authenticated;

-- Existing JWTs can outlive a suspension. Check current status on every read.
create or replace function private.current_profile_role()
returns public.role
language sql stable security definer set search_path = ''
as $$
  select role from public.profiles
  where id = (select auth.uid()) and status = 'active';
$$;

do $$
declare
  target text;
begin
  foreach target in array array[
    'profiles', 'members', 'member_plans', 'plans', 'spaces', 'space_availability_rules',
    'space_blocks', 'bookings', 'booking_status_history', 'renewals', 'system_settings',
    'audit_logs', 'notification_deliveries'
  ] loop
    execute format('create policy active_profile_required on public.%I as restrictive
      for all to authenticated using ((select private.current_profile_role()) is not null)
      with check ((select private.current_profile_role()) is not null)', target);
  end loop;
end $$;

-- Do not silently discard a member's paid entitlement if older data conflicts.
create unique index member_plans_one_active_per_member on public.member_plans(member_id)
  where status = 'active';
