begin;

-- A new dealer can create a pending profile, but cannot grant membership or
-- administrator privileges through the insert API.
create policy "New dealer profiles start without privileges"
on public.profiles
as restrictive
for insert
to authenticated
with check (
  (select public.is_carscoutza_admin())
  or (
    (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and id = (select auth.uid())
    and approval_status = 'PENDING'
    and dealer_verified is not true
    and is_admin is not true
    and admin_override is not true
    and admin_blocked is not true
    and is_paid is not true
    and active is false
    and is_active is false
    and paid_until is null
    and admin_free_until is null
    and coalesce(payment_status, 'UNPAID') in ('UNPAID', 'PENDING_VERIFICATION')
    and coalesce(plan_cars, 40) = 40
    and coalesce(vehicle_limit, 40) = 40
    and (trial_expires is null or trial_expires <= now() + interval '30 days 5 minutes')
  )
);

-- Use the same approval states as the dealer stock screens. Existing
-- ownership policies still determine which individual vehicles may be edited.
create function public.can_manage_dealer_stock_for_session()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
    and (
      (select public.is_carscoutza_admin())
      or exists (
        select 1 from public.profiles p
        where p.id = (select auth.uid())
          and p.admin_blocked is not true
          and (p.approval_status = 'PENDING'
            or (p.approval_status = 'ACTIVE' and p.dealer_verified is true))
      )
    );
$$;

revoke all on function public.can_manage_dealer_stock_for_session() from public, anon;
grant execute on function public.can_manage_dealer_stock_for_session() to authenticated, service_role;

create policy "Stock insert requires dealer access"
on public.vehicles as restrictive for insert to authenticated
with check ((select public.can_manage_dealer_stock_for_session()));

create policy "Stock update requires dealer access"
on public.vehicles as restrictive for update to authenticated
using ((select public.can_manage_dealer_stock_for_session()))
with check ((select public.can_manage_dealer_stock_for_session()));

create policy "Stock delete requires dealer access"
on public.vehicles as restrictive for delete to authenticated
using ((select public.can_manage_dealer_stock_for_session()));

commit;
