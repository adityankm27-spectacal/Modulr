-- Only paying students can enter giveaways: a subscription that grants access right now
-- (the same rule as has_subject_access, without admin, free-access or trial exceptions).
-- TypeScript twin: getBilling(...).hasSubscriptionAccess in apps/web/src/lib/billing.

create function public.has_paid_subscription(p_user uuid default auth.uid()) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_grace_days integer := coalesce((public.setting('billing.grace_days') #>> '{}')::integer, 3);
begin
  if p_user is null or not public.can_inspect_user(p_user) then
    return false;
  end if;

  return exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user
      and (
        s.status = 'active'
        or (
          s.status in ('cancelled', 'pending')
          and now() < coalesce(
            s.grace_until,
            s.current_period_end + make_interval(days => v_grace_days)
          )
        )
        or (
          s.status = 'halted'
          and now() < s.current_period_end
        )
      )
  );
end;
$$;

revoke all on function public.has_paid_subscription(uuid) from public, anon;
grant execute on function public.has_paid_subscription(uuid) to authenticated, service_role;

drop policy own_insert on public.giveaway_entries;
create policy own_insert on public.giveaway_entries for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.has_paid_subscription())
  );
