-- Amour Cafe: Menu Catalog, Historical Website Orders (600 baseline), and Sample Reservations
-- Idempotent seed script. Run after 001_amour_rbac_menu_orders.sql.

-- 1. Menu Items (16 items: 7 signature + 9 student-friendly Kota staples)
insert into public.menu_items (
  id,
  slug,
  name,
  category,
  description,
  price_inr,
  dietary_tag,
  prep_time_mins,
  image_path,
  is_featured,
  is_available,
  is_archived
) values
  (
    '00000000-0000-4000-8000-000000001001',
    'cappuccino',
    'Cappuccino',
    'Signature Coffee',
    'Double shot of house-roasted Chikmagalur espresso folded into silky micro-foamed milk, served in warm speckled stoneware.',
    170,
    'Vegetarian',
    5,
    '/src/images/39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001002',
    'burnt-honey-cortado',
    'Burnt Honey Cortado',
    'Signature Coffee',
    'Equal parts ristretto espresso and textured milk kissed with caramelized wildflower honey and a pinch of flaky sea salt.',
    185,
    'Vegetarian',
    5,
    '/src/images/71d0a836-0feb-40ac-9a1a-340d53262b0f.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001003',
    'iced-valencia-orange-espresso-tonic',
    'Iced Valencia Orange Espresso Tonic',
    'Signature Coffee',
    'Bright double espresso layered over chilled botanical tonic water, dehydrated Valencia blood orange, and fresh rosemary.',
    210,
    'Vegan',
    4,
    '/src/images/fe45b221-8714-45a5-a660-b9d510c9dd93.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001004',
    'truffle-mushroom-croissant',
    'Truffle Mushroom Croissant',
    'All-Day Savoury',
    'Flaky laminated butter croissant stuffed with garlic-roasted cremini mushrooms, aged cheddar, thyme, and white truffle oil.',
    245,
    'Vegetarian',
    8,
    '/src/images/7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001005',
    'avocado-feta-sourdough-tartine',
    'Avocado Feta Sourdough Tartine',
    'All-Day Savoury',
    'Thick-cut country sourdough topped with smashed Hass avocado, whipped feta, toasted seed dukkah, pickled shallots, and microgreens.',
    285,
    'Vegetarian',
    9,
    '/src/images/d44be895-42b9-4f6b-aed3-c6dca0693a00.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001006',
    'saffron-pistachio-tres-leches',
    'Saffron Pistachio Tres Leches',
    'Patisserie & Desserts',
    'Tender vanilla sponge soaked in Pampore saffron three-milk reduction, finished with lightly whipped cream, roasted pistachios, and rose petals.',
    275,
    'Eggetarian',
    4,
    '/src/images/9fa39929-b1aa-497f-a331-ffd641dc6c31.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001007',
    'burnt-basque-cheesecake',
    'Burnt Basque Cheesecake',
    'Patisserie & Desserts',
    'Crustless San Sebastián cheesecake baked at high heat for a deeply caramelized top and custard-soft centre with seasonal berry compote.',
    295,
    'Eggetarian',
    4,
    '/src/images/e53e8cc8-00d4-45ce-8815-16be3d59fd62.webp',
    true,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001008',
    'classic-cold-coffee',
    'Classic Cold Coffee',
    'Signature Coffee',
    'Chilled house espresso shaken with creamy milk and raw cane sugar—refreshing, velvety, and built for Kota afternoons.',
    150,
    'Vegetarian',
    4,
    '/src/images/39ee9503-e241-42ee-8daa-dcaa7dd7cda6.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001009',
    'spiced-masala-chai-latte',
    'Spiced Masala Chai Latte',
    'Artisanal Teas',
    'Assam second-flush CTC simmered with crushed green cardamom, ginger, black peppercorn, and steamed milk.',
    130,
    'Vegetarian',
    6,
    '/src/images/71d0a836-0feb-40ac-9a1a-340d53262b0f.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001010',
    'kashmiri-kahwa-saffron-infusion',
    'Kashmiri Kahwa & Saffron Infusion',
    'Artisanal Teas',
    'Delicate green tea steeped with cinnamon bark, cardamom pods, saffron strands, and slivered toasted almonds.',
    155,
    'Vegan',
    5,
    '/src/images/fe45b221-8714-45a5-a660-b9d510c9dd93.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001011',
    'smoked-paneer-pesto-ciabatta',
    'Smoked Paneer & Pesto Ciabatta',
    'All-Day Savoury',
    'Crisp stone-baked ciabatta pressed with charcoal-smoked malai paneer, house basil pesto, sun-dried tomatoes, and rocket.',
    225,
    'Vegetarian',
    8,
    '/src/images/d44be895-42b9-4f6b-aed3-c6dca0693a00.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001012',
    'classic-margherita-basil-focaccia',
    'Classic Margherita & Basil Focaccia',
    'All-Day Savoury',
    'Rosemary sea-salt focaccia baked with San Marzano tomato passata, fresh buffalo mozzarella, and sweet basil leaves.',
    240,
    'Vegetarian',
    9,
    '/src/images/7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001013',
    'crispy-peri-peri-wedges-herb-aioli',
    'Crispy Peri-Peri Wedges & Herb Aioli',
    'All-Day Savoury',
    'Skin-on hand-cut potato wedges dusted in house peri-peri spice blend, served crisp with roasted garlic herb aioli.',
    145,
    'Vegetarian',
    7,
    '/src/images/3e24036a-1ead-4898-93a9-83d3990c57f1.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001014',
    'classic-french-butter-croissant',
    'Classic French Butter Croissant',
    'Patisserie & Desserts',
    'Twenty-seven-layer laminated croissant crafted with cultured French butter for a shattering golden crust and tender crumb.',
    140,
    'Vegetarian',
    3,
    '/src/images/7868aa1f-594e-4bca-8cb1-e18c7da51f8f.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001015',
    'dark-chocolate-sea-salt-babka-knot',
    'Dark Chocolate & Sea Salt Babka Knot',
    'Patisserie & Desserts',
    'Braided brioche pastry swirled with 70% dark chocolate ganache, espresso glaze, and Maldon sea salt flakes.',
    175,
    'Vegetarian',
    4,
    '/src/images/e53e8cc8-00d4-45ce-8815-16be3d59fd62.webp',
    false,
    true,
    false
  ),
  (
    '00000000-0000-4000-8000-000000001016',
    'the-morning-lecture-combo',
    'The Morning Lecture Combo (Cappuccino + Butter Croissant)',
    'Student Combos',
    'Built for 8:30 AM campus mornings—one freshly pulled Cappuccino paired with a warm Classic French Butter Croissant.',
    260,
    'Vegetarian',
    6,
    '/src/images/3e24036a-1ead-4898-93a9-83d3990c57f1.webp',
    true,
    true,
    false
  )
on conflict (slug) do update set
  name = excluded.name,
  category = excluded.category,
  description = excluded.description,
  price_inr = excluded.price_inr,
  dietary_tag = excluded.dietary_tag,
  prep_time_mins = excluded.prep_time_mins,
  image_path = excluded.image_path,
  is_featured = excluded.is_featured,
  is_available = excluded.is_available,
  is_archived = excluded.is_archived;

-- 2. Historical Website Orders Baseline (600 website-only orders, is_seeded = true)
-- Distribution:
--   1..14   => Last 24 Hours (14 orders)
--   15..65  => Days 2..7 (51 orders => 65 in Last 7 Days)
--   66..240 => Days 8..30 (175 orders => 240 in Last 30 Days)
--   241..600=> Days 31..120 (360 orders => 600 All-Time)
--   ~8% cancelled (48 orders across all buckets)
do $$
declare
  menu_arr jsonb;
  names text[] := array[
    'Aarav Sharma', 'Ananya Verma', 'Rohan Kulkarni', 'Diya Nair', 'Kabir Mehta',
    'Ishita Joshi', 'Vivaan Gupta', 'Meera Rathore', 'Aditya Singh', 'Naina Bansal',
    'Siddharth Patel', 'Kavya Iyer', 'Arjun Saxena', 'Tanvi Deshmukh', 'Pranav Tiwari',
    'Rhea Chatterjee', 'Devansh Agarwal', 'Sanya Malhotra', 'Kunal Chauhan', 'Aditi Mishra'
  ];
  cancel_reasons text[] := array[
    'Customer changed plans before pickup',
    'Class schedule shifted — rescheduled order',
    'Duplicate order placed by mistake',
    'Delayed transit to campus gate'
  ];
  i integer;
  item_count integer;
  idx1 integer;
  idx2 integer;
  qty1 integer;
  qty2 integer;
  m1 jsonb;
  m2 jsonb;
  order_items jsonb;
  sub_inr integer;
  tax_inr integer;
  tot_inr integer;
  ord_status text;
  ord_cancel text;
  ord_type text;
  ord_ts timestamptz;
  code text;
begin
  select jsonb_agg(
    jsonb_build_object(
      'item_id', id,
      'name', name,
      'price_inr', price_inr
    ) order by created_at asc
  )
  into menu_arr
  from public.menu_items
  where is_archived = false;

  item_count := jsonb_array_length(menu_arr);
  if item_count = 0 then
    return;
  end if;

  for i in 1..600 loop
    code := 'AMR-' || lpad((1000 + i)::text, 4, '0');

    -- Weighted popular student items + signature items
    idx1 := ((i * 7 + (i % 5)) % item_count);
    idx2 := ((i * 11 + 3) % item_count);
    if idx2 = idx1 then
      idx2 := (idx1 + 1) % item_count;
    end if;

    qty1 := case when i % 4 = 0 then 2 else 1 end;
    qty2 := case when i % 3 = 0 then 1 else 0 end;

    m1 := menu_arr -> idx1;
    m2 := menu_arr -> idx2;

    if qty2 > 0 then
      order_items := jsonb_build_array(
        jsonb_build_object(
          'item_id', m1 ->> 'item_id',
          'name', m1 ->> 'name',
          'qty', qty1,
          'unit_price_inr', (m1 ->> 'price_inr')::integer,
          'notes', null
        ),
        jsonb_build_object(
          'item_id', m2 ->> 'item_id',
          'name', m2 ->> 'name',
          'qty', qty2,
          'unit_price_inr', (m2 ->> 'price_inr')::integer,
          'notes', null
        )
      );
      tot_inr := ((m1 ->> 'price_inr')::integer * qty1) + ((m2 ->> 'price_inr')::integer * qty2);
    else
      order_items := jsonb_build_array(
        jsonb_build_object(
          'item_id', m1 ->> 'item_id',
          'name', m1 ->> 'name',
          'qty', qty1,
          'unit_price_inr', (m1 ->> 'price_inr')::integer,
          'notes', null
        )
      );
      tot_inr := (m1 ->> 'price_inr')::integer * qty1;
    end if;

    -- 5% GST inclusive calculation consistent with integer INR
    sub_inr := round(tot_inr / 1.05)::integer;
    tax_inr := tot_inr - sub_inr;

    if i <= 14 then
      ord_ts := now() - ((i * 90) || ' minutes')::interval;
    elsif i <= 65 then
      ord_ts := now() - interval '26 hours' - (((i - 15) * 165) || ' minutes')::interval;
    elsif i <= 240 then
      ord_ts := now() - interval '7 days 4 hours' - (((i - 66) * 185) || ' minutes')::interval;
    else
      ord_ts := now() - interval '30 days 6 hours' - (((i - 241) * 350) || ' minutes')::interval;
    end if;

    if i = 1 then
      ord_status := 'placed';
      ord_cancel := null;
    elsif i = 2 then
      ord_status := 'preparing';
      ord_cancel := null;
    elsif i = 3 then
      ord_status := 'accepted';
      ord_cancel := null;
    elsif i <= 576 and (i % 12 = 0) then
      ord_status := 'cancelled';
      ord_cancel := cancel_reasons[1 + (i % array_length(cancel_reasons, 1))];
    else
      ord_status := 'completed';
      ord_cancel := null;
    end if;

    ord_type := case when i % 3 = 0 then 'dine_in' else 'pickup' end;

    insert into public.orders (
      tracking_code,
      tracking_token,
      customer_name,
      customer_phone,
      order_type,
      table_label,
      source,
      items,
      subtotal_inr,
      tax_inr,
      total_inr,
      status,
      cancel_reason,
      is_seeded,
      created_at,
      updated_at
    ) values (
      code,
      'seed-tok-' || lower(code) || '-amour-baseline',
      names[1 + (i % array_length(names, 1))],
      '+9198290' || lpad(((10000 + i) % 90000 + 10000)::text, 5, '0'),
      ord_type,
      case when ord_type = 'dine_in' then 'T' || ((i % 8) + 1)::text else null end,
      'website',
      order_items,
      sub_inr,
      tax_inr,
      tot_inr,
      ord_status,
      ord_cancel,
      true,
      ord_ts,
      ord_ts
    )
    on conflict (tracking_code) do nothing;
  end loop;
end $$;

-- 3. Sample Today & Tomorrow Table Reservations (is_seeded = true)
insert into public.reservations (
  booking_code,
  tracking_token,
  customer_name,
  customer_phone,
  reservation_date,
  time_slot,
  guests,
  special_request,
  status,
  is_seeded
) values
  (
    'TBL-2091',
    'seed-res-tok-tbl-2091-amour',
    'Rohan Kulkarni',
    '+919829011201',
    (now() at time zone 'Asia/Kolkata')::date,
    '12:30',
    3,
    'Quiet corner near power outlets for project review',
    'confirmed',
    true
  ),
  (
    'TBL-2092',
    'seed-res-tok-tbl-2092-amour',
    'Ananya Sharma',
    '+919829011202',
    (now() at time zone 'Asia/Kolkata')::date,
    '16:00',
    4,
    'Window banquette if free',
    'checked_in',
    true
  ),
  (
    'TBL-2093',
    'seed-res-tok-tbl-2093-amour',
    'Dr. Vikramaditya Rao',
    '+919829011203',
    (now() at time zone 'Asia/Kolkata')::date,
    '18:30',
    2,
    'Faculty coffee meeting',
    'confirmed',
    true
  ),
  (
    'TBL-2094',
    'seed-res-tok-tbl-2094-amour',
    'Meera & Kabir',
    '+919829011204',
    (now() at time zone 'Asia/Kolkata')::date,
    '19:30',
    4,
    'Celebrating hackathon demo day',
    'pending',
    true
  ),
  (
    'TBL-2095',
    'seed-res-tok-tbl-2095-amour',
    'Siddharth Patel',
    '+919829011205',
    ((now() at time zone 'Asia/Kolkata')::date + 1),
    '11:00',
    2,
    null,
    'confirmed',
    true
  ),
  (
    'TBL-2096',
    'seed-res-tok-tbl-2096-amour',
    'Kavya Iyer',
    '+919829011206',
    ((now() at time zone 'Asia/Kolkata')::date + 1),
    '17:30',
    5,
    'Walnut communal table',
    'confirmed',
    true
  )
on conflict (booking_code) do nothing;
