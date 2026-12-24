-- Stage 4: customer engagement — favourites, messaging and notifications.

-- ----------------------------------------------------------------------------
-- Product favourites
-- ----------------------------------------------------------------------------
create table public.product_favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint product_favourites_user_product_key unique (user_id, product_id)
);

create index product_favourites_user_idx on public.product_favourites (user_id, created_at desc);
create index product_favourites_product_idx on public.product_favourites (product_id);

alter table public.product_favourites enable row level security;

create policy "Favourites: owner can read"
  on public.product_favourites for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Favourites: owner can insert"
  on public.product_favourites for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Favourites: owner can delete"
  on public.product_favourites for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on table public.product_favourites from public, anon, authenticated;
grant select, insert, delete on table public.product_favourites to authenticated;
grant all on table public.product_favourites to service_role;

-- ----------------------------------------------------------------------------
-- Conversations
-- ----------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  subject text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint conversations_subject_length
    check (subject is null or char_length(btrim(subject)) between 1 and 160)
);

create index conversations_customer_idx on public.conversations (customer_id, updated_at desc);
create index conversations_shop_idx on public.conversations (shop_id, updated_at desc);

create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function public.set_updated_at();

alter table public.conversations enable row level security;

create policy "Conversations: customer can read own"
  on public.conversations for select to authenticated
  using (customer_id = (select auth.uid()));

create policy "Conversations: shop manager can read"
  on public.conversations for select to authenticated
  using (public.current_user_can_manage_shop(shop_id));

create policy "Conversations: customer can create"
  on public.conversations for insert to authenticated
  with check (customer_id = (select auth.uid()));

create policy "Conversations: customer or shop manager can update"
  on public.conversations for update to authenticated
  using (customer_id = (select auth.uid()) or public.current_user_can_manage_shop(shop_id))
  with check (customer_id = (select auth.uid()) or public.current_user_can_manage_shop(shop_id));

revoke all on table public.conversations from public, anon, authenticated;
grant select, insert, update on table public.conversations to authenticated;
grant all on table public.conversations to service_role;

-- ----------------------------------------------------------------------------
-- Conversation messages
-- ----------------------------------------------------------------------------
create table public.conversation_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint conversation_messages_body_length
    check (char_length(btrim(body)) between 1 and 2000)
);

create index conversation_messages_conversation_idx on public.conversation_messages (conversation_id, created_at);

alter table public.conversation_messages enable row level security;

create policy "Messages: participants can read"
  on public.conversation_messages for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select auth.uid()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

create policy "Messages: participants can insert"
  on public.conversation_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select auth.uid()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

create policy "Messages: participants can mark read"
  on public.conversation_messages for update to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select auth.uid()) or public.current_user_can_manage_shop(c.shop_id))
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select auth.uid()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

revoke all on table public.conversation_messages from public, anon, authenticated;
grant select, insert, update (read_at) on table public.conversation_messages to authenticated;
grant all on table public.conversation_messages to service_role;

-- ----------------------------------------------------------------------------
-- Notifications
-- ----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  link text,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  dedup_key text unique,
  constraint notifications_type_length check (char_length(btrim(type)) between 1 and 60),
  constraint notifications_title_length check (char_length(btrim(title)) between 1 and 160)
);

create index notifications_recipient_idx on public.notifications (recipient_id, created_at desc);
create index notifications_recipient_unread_idx on public.notifications (recipient_id, read_at) where read_at is null;

alter table public.notifications enable row level security;

create policy "Notifications: owner can read"
  on public.notifications for select to authenticated
  using (recipient_id = (select auth.uid()));

create policy "Notifications: owner can update read_at"
  on public.notifications for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

create policy "Notifications: owner can delete"
  on public.notifications for delete to authenticated
  using (recipient_id = (select auth.uid()));

revoke all on table public.notifications from public, anon, authenticated;
grant select, update (read_at), delete on table public.notifications to authenticated;
grant all on table public.notifications to service_role;

-- ----------------------------------------------------------------------------
-- Notification triggers
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient uuid;
begin
  select s.owner_id into v_recipient
  from public.shops s
  where s.id = new.shop_id;

  if v_recipient is not null then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'order_created', 'New order received', 'Order ' || new.order_number || ' has been placed.', '/seller/orders/' || new.id, 'order', new.id, 'order_created:' || new.id::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create trigger orders_notify_on_insert
  after insert on public.orders
  for each row execute function public.notify_on_new_order();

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

create trigger orders_notify_on_status_change
  after update of status on public.orders
  for each row execute function public.notify_on_order_status_change();

create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer uuid;
  v_shop_owner uuid;
  v_recipient uuid;
begin
  select c.customer_id, s.owner_id into v_customer, v_shop_owner
  from public.conversations c
  join public.shops s on s.id = c.shop_id
  where c.id = new.conversation_id;

  if new.sender_id = v_customer then
    v_recipient := v_shop_owner;
  else
    v_recipient := v_customer;
  end if;

  if v_recipient is not null and v_recipient <> new.sender_id then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'new_message', 'New message', left(new.body, 120), '/customer/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create trigger conversation_messages_notify_on_insert
  after insert on public.conversation_messages
  for each row execute function public.notify_on_new_message();

comment on table public.product_favourites is 'Customer saved products. Owner-only access.';
comment on table public.conversations is 'Customer-seller conversations scoped to a shop.';
comment on table public.conversation_messages is 'Messages within a conversation.';
comment on table public.notifications is 'In-app notifications for users.';