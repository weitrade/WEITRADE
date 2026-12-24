-- Stage 4 polish: notify all authorized shop managers/owners for orders and messages.

create or replace function public.notify_on_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  for v_recipient in
    select sm.user_id
    from public.shop_members sm
    where sm.shop_id = new.shop_id
      and sm.member_role in ('owner'::public.shop_member_role, 'manager'::public.shop_member_role)
  loop
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'order_created', 'New order received', 'Order ' || new.order_number || ' has been placed.', '/seller/orders/' || new.id, 'order', new.id, 'order_created:' || new.id::text || ':' || v_recipient::text)
    on conflict (dedup_key) do nothing;
  end loop;
  return new;
end;
$$;

create or replace function public.notify_on_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (new.customer_id, 'order_status', 'Order status updated', 'Order ' || new.order_number || ' is now ' || new.status || '.', '/customer/orders/' || new.id, 'order', new.id, 'order_status:' || new.id::text || ':' || new.status::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_recipient uuid;
begin
  select c.customer_id into v_customer
  from public.conversations c
  where c.id = new.conversation_id;

  if new.sender_id = v_customer then
    -- notify all authorized shop managers/owners except the sender
    for v_recipient in
      select sm.user_id
      from public.conversations c
      join public.shop_members sm on sm.shop_id = c.shop_id
      where c.id = new.conversation_id
        and sm.member_role in ('owner'::public.shop_member_role, 'manager'::public.shop_member_role)
        and sm.user_id <> new.sender_id
    loop
      insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
      values (v_recipient, 'new_message', 'New message', left(new.body, 120), '/seller/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text || ':' || v_recipient::text)
      on conflict (dedup_key) do nothing;
    end loop;
  else
    -- sender is seller/manager: notify customer
    if v_customer is not null and v_customer <> new.sender_id then
      insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
      values (v_customer, 'new_message', 'New message', left(new.body, 120), '/customer/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text || ':' || v_customer::text)
      on conflict (dedup_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;