-- =====================================================================
-- Bean & Brew: seed data (all fictional)
-- Run AFTER schema.sql, on empty categories/products tables.
-- 3 categories, 12 products: 1 inactive, 1 active with zero stock.
-- =====================================================================

insert into categories (name) values ('Coffee Beans'), ('Drinkware'), ('Accessories');

insert into products (category_id, name, description, image_url, price, stock, is_active)
select c.id, p.name, p.description, p.image_url, p.price, p.stock, p.is_active
from (values
  ('Coffee Beans','Cebu Highland Blend','Medium roast with chocolate notes.','https://picsum.photos/seed/p1/400/300',120.00,40,true),
  ('Coffee Beans','Dark Roast Classic','Bold and smoky, great for espresso.','https://picsum.photos/seed/p2/400/300',135.00,25,true),
  ('Coffee Beans','Light Roast Sampler','Bright and fruity sample pack.','https://picsum.photos/seed/p3/400/300',99.00,30,true),
  ('Coffee Beans','Decaf House Blend','Smooth decaffeinated blend.','https://picsum.photos/seed/p4/400/300',110.00,0,true),          -- active, out of stock
  ('Drinkware','Ceramic Mug','350ml matte ceramic mug.','https://picsum.photos/seed/p5/400/300',85.50,50,true),
  ('Drinkware','Travel Tumbler','Insulated 500ml tumbler.','https://picsum.photos/seed/p6/400/300',450.00,20,true),
  ('Drinkware','Glass Cold Brew Bottle','1L bottle with silicone sleeve.','https://picsum.photos/seed/p7/400/300',325.00,15,true),
  ('Drinkware','Espresso Cup Set','Set of 4 espresso cups.','https://picsum.photos/seed/p8/400/300',280.00,12,true),
  ('Accessories','Manual Coffee Grinder','Adjustable ceramic burrs.','https://picsum.photos/seed/p9/400/300',899.00,8,true),
  ('Accessories','Pour-Over Dripper','Cone dripper with filters.','https://picsum.photos/seed/p10/400/300',350.00,18,true),
  ('Accessories','Gooseneck Kettle','Precision-pour 800ml kettle.','https://picsum.photos/seed/p11/400/300',1200.00,10,true),
  ('Accessories','Limited Edition Scale','Discontinued digital scale.','https://picsum.photos/seed/p12/400/300',650.00,5,false)       -- inactive
) as p(category, name, description, image_url, price, stock, is_active)
join categories c on c.name = p.category;


-- =====================================================================
-- ADMIN USER (manual steps, not automatic)
-- 1. Supabase dashboard > Authentication > Users > Add user > Create new user
--    Use DEMO-ONLY credentials and tick "Auto Confirm User".
-- 2. Run the statement below with that email.
-- 3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
-- =====================================================================

-- insert into admins (user_id)
-- select id from auth.users where email = 'your-demo-admin@example.com';