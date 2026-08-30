-- =============================================================================
-- Seed: the category taxonomy, the attribute catalogue, and three demo
-- businesses with reviews, photos, posts, products, hours and 90 days of
-- performance data so every screen has something real to render.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Categories
-- -----------------------------------------------------------------------------
insert into public.categories (id, name, slug, display_name, supports_menu, supports_bookings, icon, sort_order) values
  ('11111111-0000-4000-8000-000000000001','restaurant','restaurants','Restaurants', true,  true,  'utensils', 10),
  ('11111111-0000-4000-8000-000000000002','cafe','coffee-shops','Coffee shops',      true,  false, 'coffee',   20),
  ('11111111-0000-4000-8000-000000000003','bar','bars','Bars',                       true,  false, 'wine',     30),
  ('11111111-0000-4000-8000-000000000004','retail','shopping','Shopping',            false, false, 'bag',      40),
  ('11111111-0000-4000-8000-000000000005','beauty','beauty-salons','Beauty salons',  false, true,  'scissors', 50),
  ('11111111-0000-4000-8000-000000000006','health','health-medical','Health & medical', false, true, 'stethoscope', 60),
  ('11111111-0000-4000-8000-000000000007','home_services','home-services','Home services', false, true, 'wrench', 70),
  ('11111111-0000-4000-8000-000000000008','auto','automotive','Automotive',          false, true,  'car',      80),
  ('11111111-0000-4000-8000-000000000009','fitness','gyms-fitness','Gyms & fitness', false, true,  'dumbbell', 90),
  ('11111111-0000-4000-8000-00000000000a','professional','professional-services','Professional services', false, true, 'briefcase', 100),
  ('11111111-0000-4000-8000-00000000000b','hotel','hotels','Hotels',                 false, true,  'bed',      110),
  ('11111111-0000-4000-8000-00000000000c','entertainment','arts-entertainment','Arts & entertainment', false, false, 'ticket', 120)
on conflict (id) do nothing;

-- Sub-categories
insert into public.categories (id, parent_id, name, slug, display_name, supports_menu, supports_bookings, sort_order) values
  ('11111111-0001-4000-8000-000000000001','11111111-0000-4000-8000-000000000001','pizza','pizza-restaurants','Pizza restaurant', true, true, 1),
  ('11111111-0001-4000-8000-000000000002','11111111-0000-4000-8000-000000000001','mexican','mexican-restaurants','Mexican restaurant', true, true, 2),
  ('11111111-0001-4000-8000-000000000003','11111111-0000-4000-8000-000000000001','sushi','sushi-restaurants','Sushi restaurant', true, true, 3),
  ('11111111-0001-4000-8000-000000000004','11111111-0000-4000-8000-000000000002','roastery','coffee-roasters','Coffee roaster', true, false, 1),
  ('11111111-0001-4000-8000-000000000005','11111111-0000-4000-8000-000000000005','barber','barber-shops','Barber shop', false, true, 1),
  ('11111111-0001-4000-8000-000000000006','11111111-0000-4000-8000-000000000005','nail_salon','nail-salons','Nail salon', false, true, 2),
  ('11111111-0001-4000-8000-000000000007','11111111-0000-4000-8000-000000000007','plumber','plumbers','Plumber', false, true, 1),
  ('11111111-0001-4000-8000-000000000008','11111111-0000-4000-8000-000000000007','electrician','electricians','Electrician', false, true, 2)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Attributes: exactly the groups the real "More" tab shows.
-- -----------------------------------------------------------------------------
insert into public.attributes (key, group_name, display_name, value_type, is_highlight, sort_order) values
  ('wheelchair_accessible_entrance','Accessibility','Wheelchair accessible entrance','bool', false, 10),
  ('wheelchair_accessible_parking','Accessibility','Wheelchair accessible parking lot','bool', false, 20),
  ('wheelchair_accessible_restroom','Accessibility','Wheelchair accessible restroom','bool', false, 30),
  ('wheelchair_accessible_seating','Accessibility','Wheelchair accessible seating','bool', false, 40),

  ('women_owned','From the business','Identifies as women-owned','bool', true, 10),
  ('black_owned','From the business','Identifies as Black-owned','bool', true, 20),
  ('veteran_owned','From the business','Identifies as veteran-owned','bool', true, 30),
  ('lgbtq_friendly','From the business','LGBTQ+ friendly','bool', true, 40),
  ('family_owned','From the business','Family-owned','bool', true, 50),

  ('serves_breakfast','Offerings','Serves breakfast','bool', false, 10),
  ('serves_lunch','Offerings','Serves lunch','bool', false, 20),
  ('serves_dinner','Offerings','Serves dinner','bool', false, 30),
  ('serves_vegetarian','Offerings','Vegetarian options','bool', true, 40),
  ('serves_vegan','Offerings','Vegan options','bool', true, 50),
  ('serves_alcohol','Offerings','Serves alcohol','bool', false, 60),
  ('serves_coffee','Offerings','Great coffee','bool', false, 70),

  ('dine_in','Service options','Dine-in','bool', true, 10),
  ('takeout','Service options','Takeout','bool', true, 20),
  ('delivery','Service options','Delivery','bool', true, 30),
  ('curbside_pickup','Service options','Curbside pickup','bool', true, 40),
  ('no_contact_delivery','Service options','No-contact delivery','bool', false, 50),
  ('onsite_services','Service options','Onsite services','bool', false, 60),
  ('online_appointments','Service options','Online appointments','bool', false, 70),

  ('free_wifi','Amenities','Free Wi-Fi','bool', true, 10),
  ('restroom','Amenities','Restroom','bool', false, 20),
  ('outdoor_seating','Amenities','Outdoor seating','bool', true, 30),
  ('good_for_kids','Amenities','Good for kids','bool', false, 40),
  ('dogs_allowed','Amenities','Dogs allowed','bool', false, 50),
  ('gender_neutral_restroom','Amenities','Gender-neutral restroom','bool', false, 60),

  ('free_parking_lot','Parking','Free parking lot','bool', false, 10),
  ('free_street_parking','Parking','Free street parking','bool', false, 20),
  ('paid_parking_lot','Parking','Paid parking lot','bool', false, 30),
  ('valet_parking','Parking','Valet parking','bool', false, 40),

  ('accepts_credit_cards','Payments','Credit cards','bool', false, 10),
  ('accepts_debit_cards','Payments','Debit cards','bool', false, 20),
  ('accepts_nfc','Payments','NFC mobile payments','bool', false, 30),
  ('cash_only','Payments','Cash only','bool', false, 40),

  ('reservations_required','Planning','Reservations required','bool', false, 10),
  ('accepts_reservations','Planning','Accepts reservations','bool', false, 20),
  ('good_for_groups','Planning','Good for groups','bool', false, 30),
  ('casual_atmosphere','Atmosphere','Casual','bool', false, 10),
  ('cozy_atmosphere','Atmosphere','Cozy','bool', false, 20),
  ('trendy_atmosphere','Atmosphere','Trendy','bool', false, 30)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Demo people. Password for every demo account is: password123
-- -----------------------------------------------------------------------------
insert into auth.users (id, email, encrypted_password, raw_user_meta_data)
values
  ('22222222-0000-4000-8000-000000000001','maya@northsidecoffee.test',  extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Maya Okonkwo"}'),
  ('22222222-0000-4000-8000-000000000002','deb@northsidecoffee.test',   extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Deb Alvarez"}'),
  ('22222222-0000-4000-8000-000000000003','sam@riverstonedental.test',  extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Dr. Sam Whitfield"}'),
  ('22222222-0000-4000-8000-000000000004','jordan@example.test',        extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Jordan Reyes"}'),
  ('22222222-0000-4000-8000-000000000005','priya@example.test',         extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Priya Nadar"}'),
  ('22222222-0000-4000-8000-000000000006','chris@example.test',         extensions.crypt('password123', extensions.gen_salt('bf')), '{"full_name":"Chris Lindqvist"}')
on conflict (id) do nothing;

-- The auth trigger creates profiles; top them up with public-facing detail.
update public.profiles set contribution_points = 340, contributor_level = 4, bio = 'Always hunting the best flat white in town.'
 where id = '22222222-0000-4000-8000-000000000004';
update public.profiles set contribution_points = 120, contributor_level = 2
 where id = '22222222-0000-4000-8000-000000000005';

-- -----------------------------------------------------------------------------
-- Accounts
-- -----------------------------------------------------------------------------
insert into public.accounts (id, name, slug, type, created_by, legal_name, country, support_email) values
  ('33333333-0000-4000-8000-000000000001','Northside Coffee Co.','northside-coffee-co','organization','22222222-0000-4000-8000-000000000001','Northside Coffee Company LLC','US','hello@northsidecoffee.test'),
  ('33333333-0000-4000-8000-000000000002','Riverstone Dental','riverstone-dental','personal','22222222-0000-4000-8000-000000000003',null,'US','front@riverstonedental.test')
on conflict (id) do nothing;

insert into public.account_members (account_id, user_id, role) values
  ('33333333-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000001','primary_owner'),
  ('33333333-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000002','manager'),
  ('33333333-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000003','primary_owner')
on conflict do nothing;

insert into public.location_groups (id, account_id, name) values
  ('34343434-0000-4000-8000-000000000001','33333333-0000-4000-8000-000000000001','Austin stores')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Locations
-- -----------------------------------------------------------------------------
insert into public.locations (
  id, account_id, group_id, name, slug, store_code, description, opening_date, status,
  business_model, address_line1, locality, administrative_area, postal_code, country_code,
  latitude, longitude, timezone, primary_phone, website_url, appointment_url,
  verification_status, verified_at, published_at, created_by
) values
  ('44444444-0000-4000-8000-000000000001','33333333-0000-4000-8000-000000000001','34343434-0000-4000-8000-000000000001',
   'Northside Coffee — Congress Ave','northside-coffee-congress-ave','NS-001',
   'A neighbourhood roastery pouring single-origin espresso since 2014. We roast in-house every Tuesday, bake our own pastries, and keep a long table free for anyone who needs somewhere quiet to work.',
   '2014-03-01','published','storefront','1204 S Congress Ave','Austin','TX','78704','US',
   30.2508, -97.7495,'America/Chicago','+1 512-555-0142','https://northsidecoffee.test','https://northsidecoffee.test/order',
   'verified', now() - interval '400 days', now() - interval '400 days','22222222-0000-4000-8000-000000000001'),

  ('44444444-0000-4000-8000-000000000002','33333333-0000-4000-8000-000000000001','34343434-0000-4000-8000-000000000001',
   'Northside Coffee — Mueller','northside-coffee-mueller','NS-002',
   'Our second location, in the Mueller development. Same roast, bigger patio, dog-friendly.',
   '2019-09-14','published','storefront','1911 Aldrich St','Austin','TX','78723','US',
   30.2985, -97.7020,'America/Chicago','+1 512-555-0177','https://northsidecoffee.test',null,
   'verified', now() - interval '200 days', now() - interval '200 days','22222222-0000-4000-8000-000000000001'),

  ('44444444-0000-4000-8000-000000000003','33333333-0000-4000-8000-000000000002',null,
   'Riverstone Dental','riverstone-dental-austin',null,
   'Gentle general and cosmetic dentistry. Same-day crowns, evening appointments, and we actually run on time.',
   '2011-06-20','published','storefront','4400 Medical Pkwy','Austin','TX','78756','US',
   30.3155, -97.7390,'America/Chicago','+1 512-555-0188','https://riverstonedental.test','https://riverstonedental.test/book',
   'verified', now() - interval '900 days', now() - interval '900 days','22222222-0000-4000-8000-000000000003')
on conflict (id) do nothing;

-- Categories per location
insert into public.location_categories (location_id, category_id, is_primary) values
  ('44444444-0000-4000-8000-000000000001','11111111-0000-4000-8000-000000000002', true),
  ('44444444-0000-4000-8000-000000000001','11111111-0001-4000-8000-000000000004', false),
  ('44444444-0000-4000-8000-000000000002','11111111-0000-4000-8000-000000000002', true),
  ('44444444-0000-4000-8000-000000000003','11111111-0000-4000-8000-000000000006', true)
on conflict do nothing;

-- Attributes
insert into public.location_attributes (location_id, attribute_id, bool_value)
select '44444444-0000-4000-8000-000000000001', a.id, true
from public.attributes a
where a.key in ('free_wifi','outdoor_seating','dine_in','takeout','serves_vegan','serves_vegetarian',
                'wheelchair_accessible_entrance','wheelchair_accessible_restroom','accepts_credit_cards',
                'accepts_nfc','women_owned','good_for_kids','serves_coffee','serves_breakfast','cozy_atmosphere','free_street_parking')
on conflict do nothing;

insert into public.location_attributes (location_id, attribute_id, bool_value)
select '44444444-0000-4000-8000-000000000002', a.id, true
from public.attributes a
where a.key in ('free_wifi','outdoor_seating','dogs_allowed','dine_in','takeout','free_parking_lot',
                'wheelchair_accessible_entrance','accepts_credit_cards','women_owned','serves_coffee')
on conflict do nothing;

insert into public.location_attributes (location_id, attribute_id, bool_value)
select '44444444-0000-4000-8000-000000000003', a.id, true
from public.attributes a
where a.key in ('online_appointments','wheelchair_accessible_entrance','wheelchair_accessible_parking',
                'accepts_credit_cards','free_parking_lot','gender_neutral_restroom','lgbtq_friendly')
on conflict do nothing;

-- Regular hours: Mon-Fri 06:30-19:00, Sat-Sun 07:30-18:00 for the cafes
insert into public.business_hours (location_id, kind, day, open_time, close_time)
select l.id, 'regular', d.day::public.day_of_week, '06:30', '19:00'
from (values ('44444444-0000-4000-8000-000000000001'::uuid),('44444444-0000-4000-8000-000000000002'::uuid)) l(id)
cross join (values ('monday'),('tuesday'),('wednesday'),('thursday'),('friday')) d(day);

insert into public.business_hours (location_id, kind, day, open_time, close_time)
select l.id, 'regular', d.day::public.day_of_week, '07:30', '18:00'
from (values ('44444444-0000-4000-8000-000000000001'::uuid),('44444444-0000-4000-8000-000000000002'::uuid)) l(id)
cross join (values ('saturday'),('sunday')) d(day);

-- The dental practice: Mon-Thu 08:00-17:00 with a lunch break, Fri half day
insert into public.business_hours (location_id, kind, day, open_time, close_time) values
  ('44444444-0000-4000-8000-000000000003','regular','monday','08:00','12:00'),
  ('44444444-0000-4000-8000-000000000003','regular','monday','13:00','17:00'),
  ('44444444-0000-4000-8000-000000000003','regular','tuesday','08:00','12:00'),
  ('44444444-0000-4000-8000-000000000003','regular','tuesday','13:00','17:00'),
  ('44444444-0000-4000-8000-000000000003','regular','wednesday','08:00','12:00'),
  ('44444444-0000-4000-8000-000000000003','regular','wednesday','13:00','17:00'),
  ('44444444-0000-4000-8000-000000000003','regular','thursday','08:00','12:00'),
  ('44444444-0000-4000-8000-000000000003','regular','thursday','13:00','19:00'),
  ('44444444-0000-4000-8000-000000000003','regular','friday','08:00','13:00');

-- "More hours": the roastery's happy hour and the cafe kitchen
insert into public.business_hours (location_id, kind, day, open_time, close_time)
select '44444444-0000-4000-8000-000000000001','kitchen', d.day::public.day_of_week, '07:00','14:00'
from (values ('monday'),('tuesday'),('wednesday'),('thursday'),('friday'),('saturday'),('sunday')) d(day);

-- Holiday overrides
insert into public.special_hours (location_id, kind, date, label, is_closed) values
  ('44444444-0000-4000-8000-000000000001','regular', (date_trunc('year', now()) + interval '11 months 24 days')::date, 'Christmas Day', true),
  ('44444444-0000-4000-8000-000000000002','regular', (date_trunc('year', now()) + interval '11 months 24 days')::date, 'Christmas Day', true)
on conflict do nothing;
insert into public.special_hours (location_id, kind, date, label, is_closed, open_time, close_time) values
  ('44444444-0000-4000-8000-000000000001','regular', (date_trunc('year', now()) + interval '6 months 3 days')::date, 'Independence Day', false, '08:00','14:00')
on conflict do nothing;

-- Links
insert into public.location_links (location_id, kind, url, sort_order) values
  ('44444444-0000-4000-8000-000000000001','website','https://northsidecoffee.test',1),
  ('44444444-0000-4000-8000-000000000001','order_ahead','https://northsidecoffee.test/order',2),
  ('44444444-0000-4000-8000-000000000001','instagram','https://instagram.com/northsidecoffee',3),
  ('44444444-0000-4000-8000-000000000001','menu','https://northsidecoffee.test/menu',4),
  ('44444444-0000-4000-8000-000000000003','appointment','https://riverstonedental.test/book',1),
  ('44444444-0000-4000-8000-000000000003','website','https://riverstonedental.test',2);

-- Message settings + quick replies
insert into public.message_settings (location_id, welcome_message, away_enabled, away_message) values
  ('44444444-0000-4000-8000-000000000001','Hi! Thanks for messaging Northside. We reply within about an hour while we''re open.', true, 'We''re closed right now but we''ll get back to you first thing tomorrow.'),
  ('44444444-0000-4000-8000-000000000003','Thanks for contacting Riverstone Dental. For urgent pain, please call us directly.', false, null)
on conflict do nothing;

insert into public.quick_replies (location_id, shortcut, body) values
  ('44444444-0000-4000-8000-000000000001','hours','We''re open 6:30am–7pm Monday to Friday, and 7:30am–6pm on weekends.'),
  ('44444444-0000-4000-8000-000000000001','parking','There''s free street parking on Gibson, and a paid lot behind the building.'),
  ('44444444-0000-4000-8000-000000000001','wifi','Yes — free Wi-Fi, no password, and plenty of outlets along the long table.')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Photos. URLs point at the app's own deterministic SVG placeholder route so
-- the demo renders with zero external network dependencies.
-- -----------------------------------------------------------------------------
insert into public.media (id, location_id, category, source, storage_path, url, thumbnail_url, width, height, caption, is_cover, is_logo, sort_order, uploaded_by) values
  ('55555555-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','cover','owner','demo/ns-cover.jpg','/api/img/ns-cover?w=1600&h=900&label=Northside%20Coffee','/api/img/ns-cover?w=400&h=225',1600,900,'The long table at golden hour', true, false, 0,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001','logo','owner','demo/ns-logo.png','/api/img/ns-logo?w=512&h=512&label=NC','/api/img/ns-logo?w=96&h=96',512,512,'Logo', false, true, 0,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000001','interior','owner','demo/ns-int-1.jpg','/api/img/ns-int-1?w=1200&h=800&label=Interior','/api/img/ns-int-1?w=300&h=200',1200,800,'Counter and pastry case', false,false,1,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000004','44444444-0000-4000-8000-000000000001','food_and_drink','owner','demo/ns-drink-1.jpg','/api/img/ns-drink-1?w=1200&h=800&label=Flat%20white','/api/img/ns-drink-1?w=300&h=200',1200,800,'Flat white, single origin Ethiopia', false,false,2,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000001','exterior','customer','demo/ns-ext-1.jpg','/api/img/ns-ext-1?w=1200&h=800&label=Storefront','/api/img/ns-ext-1?w=300&h=200',1200,800,'Corner storefront on Congress', false,false,3,'22222222-0000-4000-8000-000000000004'),
  ('55555555-0000-4000-8000-000000000006','44444444-0000-4000-8000-000000000001','team','owner','demo/ns-team.jpg','/api/img/ns-team?w=1200&h=800&label=Our%20team','/api/img/ns-team?w=300&h=200',1200,800,'Saturday crew', false,false,4,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000007','44444444-0000-4000-8000-000000000001','at_work','owner','demo/ns-roast.jpg','/api/img/ns-roast?w=1200&h=800&label=Roasting','/api/img/ns-roast?w=300&h=200',1200,800,'Tuesday roast day', false,false,5,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000008','44444444-0000-4000-8000-000000000002','cover','owner','demo/mu-cover.jpg','/api/img/mu-cover?w=1600&h=900&label=Northside%20Mueller','/api/img/mu-cover?w=400&h=225',1600,900,'The patio', true,false,0,'22222222-0000-4000-8000-000000000001'),
  ('55555555-0000-4000-8000-000000000009','44444444-0000-4000-8000-000000000003','cover','owner','demo/rd-cover.jpg','/api/img/rd-cover?w=1600&h=900&label=Riverstone%20Dental','/api/img/rd-cover?w=400&h=225',1600,900,'Reception', true,false,0,'22222222-0000-4000-8000-000000000003'),
  ('55555555-0000-4000-8000-00000000000a','44444444-0000-4000-8000-000000000003','interior','owner','demo/rd-int.jpg','/api/img/rd-int?w=1200&h=800&label=Treatment%20room','/api/img/rd-int?w=300&h=200',1200,800,'Treatment room 2', false,false,1,'22222222-0000-4000-8000-000000000003'),
  ('55555555-0000-4000-8000-00000000000b','44444444-0000-4000-8000-000000000001','product','owner','demo/ns-bag.jpg','/api/img/ns-bag?w=1200&h=1200&label=Beans','/api/img/ns-bag?w=300&h=300',1200,1200,'12oz retail bag', false,false,6,'22222222-0000-4000-8000-000000000001')
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Reviews (+ one owner reply, one unanswered, one with photos)
-- -----------------------------------------------------------------------------
insert into public.reviews (id, location_id, author_id, author_name, rating, body, created_at, helpful_count, aspect_ratings) values
  ('66666666-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004','Jordan Reyes',5,
   'Genuinely the best espresso in South Austin. The Ethiopian single origin they were pouring last week was extraordinary — floral without being soapy. Staff remember your order after two visits. The long table is a great place to work, and nobody hassles you for camping.',
   now() - interval '6 days', 14, '{"coffee":5,"service":5,"atmosphere":5}'),
  ('66666666-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000005','Priya Nadar',4,
   'Great coffee and lovely people. Only knocking one star because it gets loud between 8 and 10 on weekday mornings and there is nowhere to sit. Come after 10 and it is perfect.',
   now() - interval '2 days', 3, '{"coffee":5,"service":4,"atmosphere":3}'),
  ('66666666-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000006','Chris Lindqvist',2,
   'Waited 20 minutes for a filter coffee and it came out cold. The person at the counter was apologetic and remade it, so not all bad, but that was a rough morning.',
   now() - interval '19 hours', 1, '{"coffee":2,"service":3}'),
  ('66666666-0000-4000-8000-000000000004','44444444-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000004','Jordan Reyes',5,
   'The Mueller patio is the move. Brought the dog, got a puppuccino, sat in the sun for an hour. Same excellent beans as Congress.',
   now() - interval '30 days', 8, '{}'),
  ('66666666-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000003','22222222-0000-4000-8000-000000000005','Priya Nadar',5,
   'I have real dental anxiety and this is the first practice that has ever made it easy. They explained every step, ran exactly on time, and the same-day crown was done in one visit.',
   now() - interval '11 days', 22, '{}'),
  ('66666666-0000-4000-8000-000000000006','44444444-0000-4000-8000-000000000003','22222222-0000-4000-8000-000000000006','Chris Lindqvist',4,
   'Good care, fair pricing, easy parking. Front desk took a while to sort out my insurance but they got there.',
   now() - interval '40 days', 2, '{}')
on conflict (id) do nothing;

insert into public.review_media (review_id, media_id) values
  ('66666666-0000-4000-8000-000000000001','55555555-0000-4000-8000-000000000005')
on conflict do nothing;

insert into public.review_replies (review_id, location_id, body, author_id, created_at) values
  ('66666666-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001',
   'Jordan, this made our whole week — thank you. That Ethiopia (Guji, natural process) is back on bar Thursday. See you at the long table.',
   '22222222-0000-4000-8000-000000000001', now() - interval '5 days'),
  ('66666666-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000003',
   'Thank you Priya — running on time is something we work hard at, so it means a lot that you noticed. See you at your six-month check-up.',
   '22222222-0000-4000-8000-000000000003', now() - interval '10 days')
on conflict do nothing;

insert into public.review_votes (review_id, user_id, is_helpful) values
  ('66666666-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000005', true),
  ('66666666-0000-4000-8000-000000000005','22222222-0000-4000-8000-000000000004', true)
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Q&A
-- -----------------------------------------------------------------------------
insert into public.questions (id, location_id, author_id, author_name, body, upvotes, created_at) values
  ('77777777-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000005','Priya Nadar','Do you have oat milk, and is there an upcharge?', 12, now() - interval '20 days'),
  ('77777777-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000006','Chris Lindqvist','Is there anywhere to park nearby on a Saturday morning?', 5, now() - interval '9 days'),
  ('77777777-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000003','22222222-0000-4000-8000-000000000004','Jordan Reyes','Do you take Delta Dental PPO?', 7, now() - interval '3 days')
on conflict (id) do nothing;

insert into public.answers (question_id, author_id, author_name, body, is_owner_answer, upvotes, created_at) values
  ('77777777-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000001','Northside Coffee Co.','Yes — oat, almond and whole. No upcharge on any of them, and we never have.', true, 9, now() - interval '19 days'),
  ('77777777-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004','Jordan Reyes','Can confirm, no upcharge. The oat they use steams really well too.', false, 2, now() - interval '18 days'),
  ('77777777-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000001','Northside Coffee Co.','Free street parking on Gibson and Milton, and there is a paid lot behind the building that is usually empty before 10am.', true, 4, now() - interval '8 days')
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Posts
-- -----------------------------------------------------------------------------
insert into public.posts (id, location_id, type, status, title, body, media_id, cta, cta_url, published_at, expires_at, view_count, click_count, created_by) values
  ('88888888-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','update','live', null,
   'New single origin on bar this week: Guji, Ethiopia — natural process, tasting like blueberry and bergamot. Roasted Tuesday, on bar Thursday.',
   '55555555-0000-4000-8000-000000000004','learn_more','https://northsidecoffee.test/coffee',
   now() - interval '2 days', now() + interval '5 days', 1840, 96, '22222222-0000-4000-8000-000000000001'),
  ('88888888-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001','offer','live','20% off your first bag of beans',
   'New here? Take 20% off any 12oz retail bag. Show this at the counter or use the code online.',
   '55555555-0000-4000-8000-00000000000b','get_offer','https://northsidecoffee.test/shop',
   now() - interval '10 days', now() + interval '20 days', 4310, 512, '22222222-0000-4000-8000-000000000001'),
  ('88888888-0000-4000-8000-000000000004','44444444-0000-4000-8000-000000000001','update','scheduled', null,
   'Holiday hours: we close at 2pm on Christmas Eve and are closed Christmas Day.',
   null,'none',null, null, null, 0, 0, '22222222-0000-4000-8000-000000000002'),
  ('88888888-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000003','update','live', null,
   'We now offer same-day crowns. One visit, no temporary, no second numbing appointment.',
   null,'book','https://riverstonedental.test/book',
   now() - interval '4 days', now() + interval '3 days', 980, 140, '22222222-0000-4000-8000-000000000003')
on conflict (id) do nothing;

update public.posts set coupon_code = 'FIRSTBAG20', terms = 'One use per customer. Not valid with other offers. Excludes subscriptions.',
       offer_starts_at = now() - interval '10 days', offer_ends_at = now() + interval '20 days'
 where id = '88888888-0000-4000-8000-000000000002';
-- Event posts carry their dates at insert time (the check constraint requires it).
insert into public.posts (id, location_id, type, status, title, body, media_id, cta, cta_url,
                          event_starts_at, event_ends_at, published_at, expires_at, view_count, click_count, created_by)
values ('88888888-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000001','event','live','Cupping night: Ethiopia vs. Colombia',
   'Free public cupping, 7pm. Twelve seats, first come first served. We taste six coffees blind and argue about them.',
   '55555555-0000-4000-8000-000000000007','sign_up','https://northsidecoffee.test/events',
   now() + interval '11 days' + interval '19 hours', now() + interval '11 days' + interval '21 hours',
   now() - interval '1 day', now() + interval '12 days', 620, 74, '22222222-0000-4000-8000-000000000001')
on conflict (id) do nothing;
update public.posts set publish_at = now() + interval '2 days' where id = '88888888-0000-4000-8000-000000000004';

-- -----------------------------------------------------------------------------
-- Products & collections
-- -----------------------------------------------------------------------------
insert into public.product_collections (id, location_id, name, description, sort_order) values
  ('99999999-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','Coffee beans','Roasted in-house every Tuesday.',1),
  ('99999999-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001','Brewing gear','Everything we use on bar.',2),
  ('99999999-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000001','Merch',null,3)
on conflict (id) do nothing;

insert into public.products (location_id, collection_id, name, description, media_id, price_type, price_cents, price_max_cents, cta_label, cta_url, sort_order) values
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000001','Guji, Ethiopia — 12oz','Natural process. Blueberry, bergamot, stone fruit.','55555555-0000-4000-8000-00000000000b','fixed',2200,null,'Buy online','https://northsidecoffee.test/shop/guji',1),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000001','House Blend — 12oz','Chocolate, toasted almond, orange peel. Our everyday espresso.',null,'fixed',1800,null,'Buy online','https://northsidecoffee.test/shop/house',2),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000001','Decaf Colombia — 12oz','Sugarcane process decaf. Genuinely good.',null,'fixed',1900,null,null,null,3),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000001','Subscription — 2 bags / month','Rotating single origins, free local delivery.',null,'from',4000,null,'Subscribe','https://northsidecoffee.test/subscribe',4),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000002','AeroPress',null,null,'fixed',4000,null,null,null,1),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000002','Hario V60 + filters',null,null,'range',2400,3600,null,null,2),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000003','Northside tote',null,null,'fixed',1500,null,null,null,1),
  ('44444444-0000-4000-8000-000000000001','99999999-0000-4000-8000-000000000003','Enamel mug',null,null,'fixed',1600,null,null,null,2);

-- -----------------------------------------------------------------------------
-- Services (the dental practice) + service categories
-- -----------------------------------------------------------------------------
insert into public.service_categories (id, location_id, name, sort_order) values
  ('9a9a9a9a-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000003','Preventive',1),
  ('9a9a9a9a-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000003','Restorative',2),
  ('9a9a9a9a-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000003','Cosmetic',3)
on conflict (id) do nothing;

insert into public.services (id, location_id, service_category_id, kind, name, description, price_type, price_cents, price_max_cents, duration_minutes, is_bookable, sort_order) values
  ('9b9b9b9b-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000003','9a9a9a9a-0000-4000-8000-000000000001','structured','New patient exam & cleaning','Full exam, X-rays, and a hygienist cleaning.','fixed',18900,null,60,true,1),
  ('9b9b9b9b-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000003','9a9a9a9a-0000-4000-8000-000000000001','structured','Six-month check-up','Exam and cleaning for existing patients.','fixed',12900,null,45,true,2),
  ('9b9b9b9b-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000003','9a9a9a9a-0000-4000-8000-000000000002','structured','Same-day crown','Scanned, milled and fitted in one visit.','from',119000,null,120,true,3),
  ('9b9b9b9b-0000-4000-8000-000000000004','44444444-0000-4000-8000-000000000003','9a9a9a9a-0000-4000-8000-000000000002','structured','Composite filling','Tooth-coloured filling.','range',22000,38000,45,true,4),
  ('9b9b9b9b-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000003','9a9a9a9a-0000-4000-8000-000000000003','custom','In-office whitening','One 90-minute session.','fixed',45000,null,90,true,5),
  ('9b9b9b9b-0000-4000-8000-000000000006','44444444-0000-4000-8000-000000000003',null,'custom','Emergency visit','Same-day slots held daily for pain.','call',null,null,30,false,6)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Menu (the cafe)
-- -----------------------------------------------------------------------------
insert into public.menus (id, location_id, name) values
  ('9c9c9c9c-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','Main menu')
on conflict (id) do nothing;

insert into public.menu_sections (id, menu_id, name, description, sort_order) values
  ('9d9d9d9d-0000-4000-8000-000000000001','9c9c9c9c-0000-4000-8000-000000000001','Espresso',null,1),
  ('9d9d9d9d-0000-4000-8000-000000000002','9c9c9c9c-0000-4000-8000-000000000001','Filter','Brewed to order on V60.',2),
  ('9d9d9d9d-0000-4000-8000-000000000003','9c9c9c9c-0000-4000-8000-000000000001','Food','Baked here each morning.',3)
on conflict (id) do nothing;

insert into public.menu_items (section_id, name, description, price_cents, dietary, sort_order) values
  ('9d9d9d9d-0000-4000-8000-000000000001','Espresso',null,350,'{}',1),
  ('9d9d9d9d-0000-4000-8000-000000000001','Cortado',null,425,'{}',2),
  ('9d9d9d9d-0000-4000-8000-000000000001','Flat white',null,475,'{}',3),
  ('9d9d9d9d-0000-4000-8000-000000000001','Latte','Oat, almond or whole. No upcharge.',500,'{}',4),
  ('9d9d9d9d-0000-4000-8000-000000000002','V60 single origin','Rotating. Ask what is on today.',500,'{vegan}',1),
  ('9d9d9d9d-0000-4000-8000-000000000002','Cold brew',null,475,'{vegan}',2),
  ('9d9d9d9d-0000-4000-8000-000000000003','Butter croissant',null,425,'{vegetarian}',1),
  ('9d9d9d9d-0000-4000-8000-000000000003','Almond croissant',null,495,'{vegetarian}',2),
  ('9d9d9d9d-0000-4000-8000-000000000003','Avocado toast','Sourdough, chilli, lime.',1100,'{vegan}',3),
  ('9d9d9d9d-0000-4000-8000-000000000003','Breakfast taco','Egg, potato, cheese. Vegan option available.',450,'{vegetarian}',4);

-- -----------------------------------------------------------------------------
-- Bookings: resources, availability, and a handful of appointments
-- -----------------------------------------------------------------------------
insert into public.booking_resources (id, location_id, name, role_title) values
  ('9e9e9e9e-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000003','Dr. Sam Whitfield','Dentist'),
  ('9e9e9e9e-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000003','Renee Baptiste','Hygienist')
on conflict (id) do nothing;

insert into public.resource_services (resource_id, service_id)
select '9e9e9e9e-0000-4000-8000-000000000001', id from public.services where location_id = '44444444-0000-4000-8000-000000000003'
on conflict do nothing;
insert into public.resource_services (resource_id, service_id) values
  ('9e9e9e9e-0000-4000-8000-000000000002','9b9b9b9b-0000-4000-8000-000000000001'),
  ('9e9e9e9e-0000-4000-8000-000000000002','9b9b9b9b-0000-4000-8000-000000000002')
on conflict do nothing;

insert into public.availability_rules (location_id, resource_id, day, start_time, end_time, slot_minutes)
select '44444444-0000-4000-8000-000000000003', r.id, d.day::public.day_of_week, '08:00','17:00', 30
from (values ('9e9e9e9e-0000-4000-8000-000000000001'::uuid),('9e9e9e9e-0000-4000-8000-000000000002'::uuid)) r(id)
cross join (values ('monday'),('tuesday'),('wednesday'),('thursday')) d(day);

insert into public.bookings (location_id, service_id, resource_id, customer_id, customer_name, customer_email, customer_phone, starts_at, ends_at, timezone, status, price_cents, notes) values
  ('44444444-0000-4000-8000-000000000003','9b9b9b9b-0000-4000-8000-000000000002','9e9e9e9e-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000005','Priya Nadar','priya@example.test','+1 512-555-0301', date_trunc('day', now()) + interval '1 day 9 hours', date_trunc('day', now()) + interval '1 day 9 hours 45 minutes','America/Chicago','confirmed',12900,null),
  ('44444444-0000-4000-8000-000000000003','9b9b9b9b-0000-4000-8000-000000000001','9e9e9e9e-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004','Jordan Reyes','jordan@example.test','+1 512-555-0302', date_trunc('day', now()) + interval '2 days 14 hours', date_trunc('day', now()) + interval '2 days 15 hours','America/Chicago','requested',18900,'New patient, has records to transfer.'),
  ('44444444-0000-4000-8000-000000000003','9b9b9b9b-0000-4000-8000-000000000005','9e9e9e9e-0000-4000-8000-000000000001',null,'Alex Mbeki','alex@example.test','+1 512-555-0303', date_trunc('day', now()) + interval '3 days 10 hours', date_trunc('day', now()) + interval '3 days 11 hours 30 minutes','America/Chicago','confirmed',45000,null),
  ('44444444-0000-4000-8000-000000000003','9b9b9b9b-0000-4000-8000-000000000002','9e9e9e9e-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000006','Chris Lindqvist','chris@example.test',null, now() - interval '6 days', now() - interval '6 days' + interval '45 minutes','America/Chicago','completed',12900,null),
  ('44444444-0000-4000-8000-000000000003','9b9b9b9b-0000-4000-8000-000000000004','9e9e9e9e-0000-4000-8000-000000000001',null,'Dana Whitmore','dana@example.test',null, now() - interval '2 days', now() - interval '2 days' + interval '45 minutes','America/Chicago','no_show',28000,null);

-- -----------------------------------------------------------------------------
-- Messaging
-- -----------------------------------------------------------------------------
insert into public.conversations (id, location_id, customer_id, customer_name, customer_email, status, created_at) values
  ('9f9f9f9f-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000005','Priya Nadar','priya@example.test','open', now() - interval '3 hours'),
  ('9f9f9f9f-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000001',null,'Marcus Bell','marcus@example.test','open', now() - interval '1 day'),
  ('9f9f9f9f-0000-4000-8000-000000000003','44444444-0000-4000-8000-000000000003','22222222-0000-4000-8000-000000000004','Jordan Reyes','jordan@example.test','closed', now() - interval '9 days')
on conflict (id) do nothing;

insert into public.messages (conversation_id, sender, sender_id, body, created_at) values
  ('9f9f9f9f-0000-4000-8000-000000000001','auto_reply',null,'Hi! Thanks for messaging Northside. We reply within about an hour while we''re open.', now() - interval '3 hours'),
  ('9f9f9f9f-0000-4000-8000-000000000001','customer','22222222-0000-4000-8000-000000000005','Hi — do you have space for a group of six around 11 on Saturday?', now() - interval '3 hours' + interval '5 seconds'),
  ('9f9f9f9f-0000-4000-8000-000000000001','business','22222222-0000-4000-8000-000000000002','We don''t take reservations, but the long table seats eight and it usually frees up right after 11. Happy to hold it if you message when you''re 10 minutes out.', now() - interval '2 hours'),
  ('9f9f9f9f-0000-4000-8000-000000000001','customer','22222222-0000-4000-8000-000000000005','Perfect, thank you! Will do.', now() - interval '90 minutes'),
  ('9f9f9f9f-0000-4000-8000-000000000002','customer',null,'Are you hiring baristas right now?', now() - interval '1 day'),
  ('9f9f9f9f-0000-4000-8000-000000000003','customer','22222222-0000-4000-8000-000000000004','Do you validate parking?', now() - interval '9 days'),
  ('9f9f9f9f-0000-4000-8000-000000000003','business','22222222-0000-4000-8000-000000000003','Our lot is free for patients — no validation needed.', now() - interval '9 days' + interval '20 minutes');

-- -----------------------------------------------------------------------------
-- 90 days of performance data, with weekday seasonality and a slow upward trend.
-- -----------------------------------------------------------------------------
insert into public.metrics_daily (location_id, date, metric, value)
select
  l.id,
  d::date,
  m.metric,
  greatest(0, round(
      m.base
    * (1 + 0.35 * case when extract(dow from d) in (0,6) then -1 else 1 end)   -- weekday lift
    * (1 + (90 - (current_date - d::date)) * 0.004)                            -- gentle growth
    * (0.75 + (abs(hashtext(l.id::text || d::text || m.metric::text)) % 50) / 100.0) -- noise
    * l.scale
  ))::integer
from (values
    ('44444444-0000-4000-8000-000000000001'::uuid, 1.0),
    ('44444444-0000-4000-8000-000000000002'::uuid, 0.55),
    ('44444444-0000-4000-8000-000000000003'::uuid, 0.4)
  ) l(id, scale)
cross join generate_series(current_date - 89, current_date, interval '1 day') d
cross join (values
    ('impressions_search_mobile'::public.metric_key, 220.0),
    ('impressions_search_desktop', 70.0),
    ('impressions_maps_mobile', 310.0),
    ('impressions_maps_desktop', 55.0),
    ('profile_views', 140.0),
    ('search_direct', 90.0),
    ('search_discovery', 210.0),
    ('search_branded', 40.0),
    ('website_clicks', 26.0),
    ('direction_requests', 34.0),
    ('call_clicks', 11.0),
    ('message_conversations', 3.0),
    ('bookings', 2.0),
    ('photo_views', 70.0),
    ('menu_views', 18.0),
    ('post_views', 24.0),
    ('post_clicks', 4.0),
    ('order_clicks', 6.0)
  ) m(metric, base)
on conflict (location_id, date, metric) do nothing;

-- "How people found you" search terms
insert into public.search_terms (location_id, month, term, impressions) values
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'coffee near me', 4820),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'northside coffee', 3110),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'best espresso austin', 1940),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'coffee shop south congress', 1620),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'cafe with wifi austin', 1180),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'coffee roaster austin', 870),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'breakfast tacos 78704', 640),
  ('44444444-0000-4000-8000-000000000001', date_trunc('month', current_date)::date, 'oat milk latte near me', 410),
  ('44444444-0000-4000-8000-000000000003', date_trunc('month', current_date)::date, 'dentist near me', 2960),
  ('44444444-0000-4000-8000-000000000003', date_trunc('month', current_date)::date, 'same day crown austin', 1240),
  ('44444444-0000-4000-8000-000000000003', date_trunc('month', current_date)::date, 'riverstone dental', 980),
  ('44444444-0000-4000-8000-000000000003', date_trunc('month', current_date)::date, 'emergency dentist austin', 720)
on conflict do nothing;

insert into public.direction_requests (location_id, date, city, postal_code, region, country_code, count)
select '44444444-0000-4000-8000-000000000001', current_date - (n || ' days')::interval, z.city, z.zip, 'TX','US',
       greatest(1, (abs(hashtext(z.zip || n::text)) % 12))
from generate_series(0, 29) n
cross join (values ('Austin','78704'),('Austin','78701'),('Austin','78745'),('Austin','78702'),('Round Rock','78664')) z(city, zip)
on conflict do nothing;

insert into public.call_metrics (location_id, date, hour, count)
select '44444444-0000-4000-8000-000000000001', current_date - (n || ' days')::interval, h,
       greatest(0, (abs(hashtext(n::text || h::text)) % 5) - case when h between 7 and 18 then 0 else 3 end)
from generate_series(0, 29) n cross join generate_series(6, 20) h
on conflict do nothing;

-- -----------------------------------------------------------------------------
-- Public-side extras: follows, saved lists, a pending suggested edit
-- -----------------------------------------------------------------------------
insert into public.saved_lists (id, user_id, name, is_default, emoji) values
  ('9aaaaaaa-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000004','Favourites', true, '⭐'),
  ('9aaaaaaa-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000004','Want to go', false, '📍')
on conflict (id) do nothing;
insert into public.saved_places (list_id, location_id, note) values
  ('9aaaaaaa-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','Long table, best before 8am'),
  ('9aaaaaaa-0000-4000-8000-000000000002','44444444-0000-4000-8000-000000000002',null)
on conflict do nothing;

insert into public.follows (user_id, location_id) values
  ('22222222-0000-4000-8000-000000000004','44444444-0000-4000-8000-000000000001'),
  ('22222222-0000-4000-8000-000000000005','44444444-0000-4000-8000-000000000001'),
  ('22222222-0000-4000-8000-000000000006','44444444-0000-4000-8000-000000000003')
on conflict do nothing;

insert into public.suggested_edits (location_id, suggested_by, field, current_value, proposed_value, comment) values
  ('44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000006','primary_phone',
   '"+1 512-555-0142"'::jsonb, '"+1 512-555-0143"'::jsonb, 'The number on the door is different to the one listed here.'),
  ('44444444-0000-4000-8000-000000000002','22222222-0000-4000-8000-000000000004','business_hours',
   '{"sunday":"07:30-18:00"}'::jsonb, '{"sunday":"08:00-17:00"}'::jsonb, 'Sign says 8 to 5 on Sundays now.');

-- Notifications for the owner's bell menu
insert into public.notifications (user_id, location_id, kind, title, body, url, created_at) values
  ('22222222-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','new_review','New 2-star review','Chris L. left a 2-star review. Reply to show you are listening.','/dashboard/44444444-0000-4000-8000-000000000001/reviews', now() - interval '19 hours'),
  ('22222222-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','new_message','New message from Priya Nadar','Hi — do you have space for a group of six around 11 on Saturday?','/dashboard/44444444-0000-4000-8000-000000000001/messages', now() - interval '3 hours'),
  ('22222222-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','suggested_edit','Someone suggested an edit','A customer suggested a different phone number.','/dashboard/44444444-0000-4000-8000-000000000001/info', now() - interval '2 days'),
  ('22222222-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','post_expiring','Your offer expires in 3 days','"20% off your first bag of beans" stops showing on your profile soon.','/dashboard/44444444-0000-4000-8000-000000000001/posts', now() - interval '5 hours');

-- Audit trail sample
insert into public.audit_log (account_id, location_id, actor_id, actor_label, action, entity_type, entity_id, summary) values
  ('33333333-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000002','Deb Alvarez','update','location','44444444-0000-4000-8000-000000000001','Updated regular opening hours'),
  ('33333333-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000001','Maya Okonkwo','create','post','88888888-0000-4000-8000-000000000002','Published offer "20% off your first bag of beans"'),
  ('33333333-0000-4000-8000-000000000001','44444444-0000-4000-8000-000000000001','22222222-0000-4000-8000-000000000001','Maya Okonkwo','invite','member',null,'Invited deb@northsidecoffee.test as Manager');
