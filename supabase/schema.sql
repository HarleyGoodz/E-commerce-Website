-- =====================================================================
-- Bean & Brew: database schema (tables, functions, RLS policies)
-- For a FRESH Supabase project. Run in the SQL Editor, top to bottom.
-- To start over on an existing project, see reset.sql ("full rebuild").
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. TABLES
-- ---------------------------------------------------------------------

create table categories (
  id bigint generated always as identity primary key,
  name text not null check (length(btrim(name)) > 0),
  created_at timestamptz not null default now()
);
-- no duplicate names, ignoring case and surrounding spaces
create unique index categories_name_unique on categories (lower(btrim(name)));

create table products (
  id bigint generated always as identity primary key,
  category_id bigint not null references categories(id) on delete restrict,
  name text not null check (length(btrim(name)) > 0),
  description text,
  image_url text,
  price numeric(10,2) not null check (price > 0),
  stock integer not null default 0 check (stock >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create sequence order_number_seq start 1001;

create table orders (
  id bigint generated always as identity primary key,
  order_number text not null unique default ('ORD-' || nextval('order_number_seq')),
  customer_name text not null,
  customer_email text not null,           -- stored lowercased and trimmed
  contact_number text not null,
  delivery_address text not null,
  payment_method text not null
    check (payment_method in ('Cash on Delivery','E-Wallet','Bank Transfer')),
  notes text,
  total numeric(10,2) not null,
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Preparing','Shipped','Completed','Cancelled')),
  stock_restored boolean not null default false,  -- guards "restore stock exactly once"
  created_at timestamptz not null default now()
);

create table order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  product_id bigint not null references products(id) on delete restrict,  -- blocks deleting ordered products
  product_name text not null,             -- snapshot at time of order
  unit_price numeric(10,2) not null,      -- snapshot at time of order
  quantity integer not null check (quantity > 0),
  line_total numeric(10,2) not null
);

-- Admin identity: no RLS policies on purpose, so the browser can never read or write it.
create table admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);


-- ---------------------------------------------------------------------
-- 2. HELPER: is the current user an admin?
-- ---------------------------------------------------------------------

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid());
$$;
grant execute on function is_admin() to anon, authenticated;


-- ---------------------------------------------------------------------
-- 3. place_order: used by the customer checkout.
--    Validates on the server, locks product rows, rechecks price/stock,
--    computes the total from STORED prices, saves order + items together,
--    and reduces stock, all in one transaction.
-- ---------------------------------------------------------------------

create or replace function place_order(
  p_name    text,
  p_email   text,
  p_phone   text,
  p_address text,
  p_payment text,
  p_notes   text,
  p_items   jsonb   -- [{"product_id":1,"quantity":2,"unit_price":120.00}, ...]
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name    text := btrim(coalesce(p_name, ''));
  v_email   text := lower(btrim(coalesce(p_email, '')));
  v_phone   text := btrim(coalesce(p_phone, ''));
  v_address text := btrim(coalesce(p_address, ''));
  v_errors  jsonb := '{}'::jsonb;
  v_changes jsonb := '[]'::jsonb;
  v_lines   jsonb;
  v_total   numeric(10,2);
  v_order   orders;
  r         record;
begin
  -- 1. Field validation
  if v_name = '' then
    v_errors := v_errors || jsonb_build_object('name', 'Name is required.');
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    v_errors := v_errors || jsonb_build_object('email', 'Enter a valid email address.');
  end if;
  if v_phone !~ '^[0-9+ ()./-]+$'
     or length(regexp_replace(v_phone, '\D', '', 'g')) not between 7 and 15 then
    v_errors := v_errors || jsonb_build_object('phone', 'Enter a valid contact number.');
  end if;
  if v_address = '' then
    v_errors := v_errors || jsonb_build_object('address', 'Delivery address is required.');
  end if;
  if p_payment is null or p_payment not in ('Cash on Delivery','E-Wallet','Bank Transfer') then
    v_errors := v_errors || jsonb_build_object('payment', 'Choose a payment method.');
  end if;

  -- 2. Cart validation (shape, positive whole-number quantities)
  if jsonb_typeof(coalesce(p_items, 'null'::jsonb)) <> 'array'
     or jsonb_array_length(p_items) = 0
     or exists (
       select 1 from jsonb_array_elements(p_items) e
       where coalesce(e->>'product_id', '') !~ '^[0-9]{1,18}$'
          or coalesce(e->>'quantity', '')   !~ '^[0-9]{1,6}$'
          or coalesce(e->>'unit_price', '') !~ '^[0-9]+(\.[0-9]+)?$'
          or case when e->>'quantity' ~ '^[0-9]{1,6}$'
                  then (e->>'quantity')::int else 0 end < 1
     ) then
    v_errors := v_errors || jsonb_build_object('items', 'Your cart is empty or contains invalid quantities.');
  end if;

  if v_errors <> '{}'::jsonb then
    return jsonb_build_object('ok', false, 'code', 'VALIDATION', 'errors', v_errors);
  end if;

  -- 3. Merge duplicate products into one line each
  select jsonb_agg(jsonb_build_object('pid', pid, 'qty', qty, 'seen', seen))
    into v_lines
  from (
    select (e->>'product_id')::bigint     as pid,
           sum((e->>'quantity')::int)     as qty,
           max((e->>'unit_price')::numeric) as seen
    from jsonb_array_elements(p_items) e
    group by 1
  ) t;

  -- 4. Lock the product rows (consistent order avoids deadlocks)
  perform 1 from products p
   where p.id in (select x.pid from jsonb_to_recordset(v_lines) as x(pid bigint, qty int, seen numeric))
   order by p.id
   for update;

  -- 5. Recheck availability, price and stock
  for r in
    select x.pid, x.qty, x.seen, p.id as found_id, p.name, p.price, p.stock, p.is_active
    from jsonb_to_recordset(v_lines) as x(pid bigint, qty int, seen numeric)
    left join products p on p.id = x.pid
  loop
    if r.found_id is null or not r.is_active then
      v_changes := v_changes || jsonb_build_object(
        'product_id', r.pid, 'name', r.name, 'issue', 'unavailable');
    else
      if r.price <> r.seen then
        v_changes := v_changes || jsonb_build_object(
          'product_id', r.pid, 'name', r.name, 'issue', 'price_changed',
          'old_price', r.seen, 'new_price', r.price);
      end if;
      if r.stock < r.qty then
        v_changes := v_changes || jsonb_build_object(
          'product_id', r.pid, 'name', r.name, 'issue', 'insufficient_stock',
          'requested', r.qty, 'available', r.stock);
      end if;
    end if;
  end loop;

  if jsonb_array_length(v_changes) > 0 then
    return jsonb_build_object('ok', false, 'code', 'CHANGED', 'changes', v_changes);
  end if;

  -- 6. Total from STORED prices (never from the browser)
  select sum(x.qty * p.price) into v_total
  from jsonb_to_recordset(v_lines) as x(pid bigint, qty int, seen numeric)
  join products p on p.id = x.pid;

  -- 7. Save order, items (with name/price snapshot), and reduce stock
  insert into orders (customer_name, customer_email, contact_number, delivery_address,
                      payment_method, notes, total)
  values (v_name, v_email, v_phone, v_address, p_payment,
          nullif(btrim(coalesce(p_notes, '')), ''), v_total)
  returning * into v_order;

  insert into order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
  select v_order.id, p.id, p.name, p.price, x.qty, x.qty * p.price
  from jsonb_to_recordset(v_lines) as x(pid bigint, qty int, seen numeric)
  join products p on p.id = x.pid;

  update products p set stock = p.stock - x.qty
  from jsonb_to_recordset(v_lines) as x(pid bigint, qty int, seen numeric)
  where p.id = x.pid;

  -- 8. Everything the confirmation page needs
  return jsonb_build_object(
    'ok', true,
    'order', jsonb_build_object(
      'order_number', v_order.order_number,
      'status', v_order.status,
      'customer_name', v_order.customer_name,
      'customer_email', v_order.customer_email,
      'contact_number', v_order.contact_number,
      'delivery_address', v_order.delivery_address,
      'payment_method', v_order.payment_method,
      'notes', v_order.notes,
      'total', v_order.total,
      'created_at', v_order.created_at),
    'items', (select jsonb_agg(jsonb_build_object(
                'product_name', product_name, 'unit_price', unit_price,
                'quantity', quantity, 'line_total', line_total) order by id)
              from order_items where order_id = v_order.id)
  );
end;
$$;

revoke all on function place_order(text,text,text,text,text,text,jsonb) from public;
grant execute on function place_order(text,text,text,text,text,text,jsonb) to anon, authenticated;


-- ---------------------------------------------------------------------
-- 4. update_order_status: admin only.
--    Enforces Pending -> Confirmed -> Preparing -> Shipped -> Completed,
--    cancellation only from Pending/Confirmed, stock restored exactly once.
-- ---------------------------------------------------------------------

create or replace function update_order_status(p_order_id bigint, p_new_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order   orders;
  v_allowed text[];
begin
  if not is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into v_order from orders where id = p_order_id for update;  -- lock the order row
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Order not found.');
  end if;

  v_allowed := case v_order.status
    when 'Pending'   then array['Confirmed','Cancelled']
    when 'Confirmed' then array['Preparing','Cancelled']
    when 'Preparing' then array['Shipped']
    when 'Shipped'   then array['Completed']
    else array[]::text[]                       -- Completed / Cancelled are final
  end;

  if p_new_status is null or not (p_new_status = any(v_allowed)) then
    return jsonb_build_object('ok', false,
      'error', format('Cannot change status from %s to %s.', v_order.status, coalesce(p_new_status, 'nothing')));
  end if;

  if p_new_status = 'Cancelled' and not v_order.stock_restored then
    update products p set stock = p.stock + oi.qty
    from (select product_id, sum(quantity) as qty
          from order_items where order_id = v_order.id group by product_id) oi
    where p.id = oi.product_id;

    update orders set status = 'Cancelled', stock_restored = true where id = v_order.id;
  else
    update orders set status = p_new_status where id = v_order.id;
  end if;

  return jsonb_build_object('ok', true, 'status', p_new_status);
end;
$$;

revoke all on function update_order_status(bigint, text) from public;
grant execute on function update_order_status(bigint, text) to authenticated;


-- ---------------------------------------------------------------------
-- 5. Admin dashboard figures and customer summary (admin only)
-- ---------------------------------------------------------------------

create or replace function admin_dashboard_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'total_products',   (select count(*) from products),                                   -- includes inactive
    'total_orders',     (select count(*) from orders),                                     -- includes cancelled
    'pending_orders',   (select count(*) from orders where status = 'Pending'),
    'completed_orders', (select count(*) from orders where status = 'Completed'),
    'total_customers',  (select count(distinct customer_email) from orders),               -- unique normalized emails
    'total_sales',      (select coalesce(sum(total), 0) from orders where status = 'Completed')  -- Completed only
  );
end;
$$;

create or replace function admin_customers()
returns table (
  customer_email  text,
  customer_name   text,
  contact_number  text,
  order_count     bigint,
  completed_total numeric
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
  with latest as (   -- latest submitted name/contact per email
    select distinct on (o.customer_email)
           o.customer_email, o.customer_name, o.contact_number
    from orders o
    order by o.customer_email, o.created_at desc, o.id desc
  )
  select l.customer_email, l.customer_name, l.contact_number,
         (select count(*) from orders x where x.customer_email = l.customer_email),
         (select coalesce(sum(x.total), 0) from orders x
           where x.customer_email = l.customer_email and x.status = 'Completed')
  from latest l
  order by l.customer_name;
end;
$$;

revoke all on function admin_dashboard_stats() from public;
revoke all on function admin_customers() from public;
grant execute on function admin_dashboard_stats() to authenticated;
grant execute on function admin_customers() to authenticated;


-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table categories  enable row level security;
alter table products    enable row level security;
alter table orders      enable row level security;
alter table order_items enable row level security;
alter table admins      enable row level security;   -- no policies: browser can't touch it

-- Public store: read categories and ACTIVE products only
create policy "public read categories" on categories
  for select to anon, authenticated using (true);

create policy "public read active products" on products
  for select to anon, authenticated using (is_active = true);

-- Admin: full control of categories and products
create policy "admin manage categories" on categories
  for all to authenticated using (is_admin()) with check (is_admin());

create policy "admin manage products" on products
  for all to authenticated using (is_admin()) with check (is_admin());

-- Admin: read-only on orders. All order changes go through the functions above.
create policy "admin read orders" on orders
  for select to authenticated using (is_admin());

create policy "admin read order items" on order_items
  for select to authenticated using (is_admin());

-- orders / order_items have NO public policies: customers can't read or write them directly.