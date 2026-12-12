-- =====================================================================
-- Bean & Brew: reset scripts. Run ONE section at a time, not the whole file.
-- =====================================================================


-- ---------------------------------------------------------------------
-- A. RESET TEST DATA (keeps tables, products and the admin user)
--    Use after testing to get back to a clean demo state.
-- ---------------------------------------------------------------------

delete from orders;                              -- order_items are removed by cascade
alter sequence order_number_seq restart with 1001;

-- Restore seed stock by product NAME (does not depend on IDs)
update products p set stock = v.stock
from (values
  ('Cebu Highland Blend', 40), ('Dark Roast Classic', 25), ('Light Roast Sampler', 30),
  ('Decaf House Blend', 0),    ('Ceramic Mug', 50),        ('Travel Tumbler', 20),
  ('Glass Cold Brew Bottle', 15), ('Espresso Cup Set', 12), ('Manual Coffee Grinder', 8),
  ('Pour-Over Dripper', 18),   ('Gooseneck Kettle', 10),   ('Limited Edition Scale', 5)
) as v(name, stock)
where p.name = v.name;


-- ---------------------------------------------------------------------
-- B. FULL REBUILD (DANGER: deletes ALL store data)
--    Drops every table and function, then run schema.sql and seed.sql again.
--    Your Supabase Auth users are NOT deleted, but you must re-insert the
--    admin row (see the end of seed.sql).
-- ---------------------------------------------------------------------

-- drop table if exists order_items, orders, products, categories, admins cascade;
-- drop sequence if exists order_number_seq;
-- drop function if exists place_order(text,text,text,text,text,text,jsonb);
-- drop function if exists update_order_status(bigint, text);
-- drop function if exists admin_dashboard_stats();
-- drop function if exists admin_customers();
-- drop function if exists is_admin();