-- =============================================================================
-- 015  Reference data: the category taxonomy, the full attribute catalogue and
--      the structured services Google suggests per category.
--
--      This is not demo data -- a production deployment needs it -- so it lives
--      in a migration rather than in seed.sql, and every insert is idempotent.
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

insert into public.categories (id, parent_id, name, slug, display_name, supports_menu, supports_bookings, sort_order) values
  ('11111111-0001-4000-8000-000000000001','11111111-0000-4000-8000-000000000001','pizza','pizza-restaurants','Pizza restaurant', true, true, 1),
  ('11111111-0001-4000-8000-000000000002','11111111-0000-4000-8000-000000000001','mexican','mexican-restaurants','Mexican restaurant', true, true, 2),
  ('11111111-0001-4000-8000-000000000003','11111111-0000-4000-8000-000000000001','sushi','sushi-restaurants','Sushi restaurant', true, true, 3),
  ('11111111-0001-4000-8000-000000000004','11111111-0000-4000-8000-000000000002','roastery','coffee-roasters','Coffee roaster', true, false, 1),
  ('11111111-0001-4000-8000-000000000005','11111111-0000-4000-8000-000000000005','barber','barber-shops','Barber shop', false, true, 1),
  ('11111111-0001-4000-8000-000000000006','11111111-0000-4000-8000-000000000005','nail_salon','nail-salons','Nail salon', false, true, 2),
  ('11111111-0001-4000-8000-000000000007','11111111-0000-4000-8000-000000000007','plumber','plumbers','Plumber', false, true, 1),
  ('11111111-0001-4000-8000-000000000008','11111111-0000-4000-8000-000000000007','electrician','electricians','Electrician', false, true, 2),
  ('11111111-0001-4000-8000-000000000009','11111111-0000-4000-8000-000000000006','dentist','dentists','Dentist', false, true, 1),
  ('11111111-0001-4000-8000-00000000000a','11111111-0000-4000-8000-000000000006','physio','physiotherapists','Physiotherapist', false, true, 2),
  ('11111111-0001-4000-8000-00000000000b','11111111-0000-4000-8000-000000000008','auto_repair','auto-repair','Auto repair shop', false, true, 1),
  ('11111111-0001-4000-8000-00000000000c','11111111-0000-4000-8000-000000000009','yoga','yoga-studios','Yoga studio', false, true, 1)
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- Attributes. The groups mirror the ones Google surfaces under "More".
-- -----------------------------------------------------------------------------
insert into public.attributes (key, group_name, display_name, value_type, is_highlight, sort_order) values
  -- Accessibility
  ('wheelchair_accessible_entrance','Accessibility','Wheelchair accessible entrance','bool', false, 10),
  ('wheelchair_accessible_parking','Accessibility','Wheelchair accessible parking lot','bool', false, 20),
  ('wheelchair_accessible_restroom','Accessibility','Wheelchair accessible restroom','bool', false, 30),
  ('wheelchair_accessible_seating','Accessibility','Wheelchair accessible seating','bool', false, 40),
  ('wheelchair_accessible_elevator','Accessibility','Wheelchair accessible lift','bool', false, 50),
  ('assistive_hearing_loop','Accessibility','Assistive hearing loop','bool', false, 60),
  ('braille_menu','Accessibility','Braille menu','bool', false, 70),

  -- From the business (identity attributes)
  ('women_owned','From the business','Identifies as women-owned','bool', true, 10),
  ('black_owned','From the business','Identifies as Black-owned','bool', true, 20),
  ('veteran_owned','From the business','Identifies as veteran-owned','bool', true, 30),
  ('lgbtq_owned','From the business','Identifies as LGBTQ+ owned','bool', true, 40),
  ('asian_owned','From the business','Identifies as Asian-owned','bool', true, 50),
  ('latino_owned','From the business','Identifies as Latino-owned','bool', true, 60),
  ('disabled_owned','From the business','Identifies as disabled-owned','bool', true, 70),
  ('lgbtq_friendly','From the business','LGBTQ+ friendly','bool', true, 80),
  ('transgender_safespace','From the business','Transgender safespace','bool', true, 90),
  ('family_owned','From the business','Family-owned','bool', true, 100),

  -- Service options
  ('dine_in','Service options','Dine-in','bool', true, 10),
  ('takeout','Service options','Takeout','bool', true, 20),
  ('delivery','Service options','Delivery','bool', true, 30),
  ('curbside_pickup','Service options','Kerbside pickup','bool', true, 40),
  ('no_contact_delivery','Service options','No-contact delivery','bool', false, 50),
  ('onsite_services','Service options','Onsite services','bool', false, 60),
  ('online_appointments','Service options','Online appointments','bool', false, 70),
  ('same_day_delivery','Service options','Same-day delivery','bool', false, 80),
  ('in_store_shopping','Service options','In-store shopping','bool', false, 90),
  ('in_store_pickup','Service options','In-store pickup','bool', false, 100),
  ('language_assistance','Service options','Language assistance','bool', false, 110),

  -- Offerings
  ('serves_breakfast','Offerings','Serves breakfast','bool', false, 10),
  ('serves_lunch','Offerings','Serves lunch','bool', false, 20),
  ('serves_dinner','Offerings','Serves dinner','bool', false, 30),
  ('serves_vegetarian','Offerings','Vegetarian options','bool', true, 40),
  ('serves_vegan','Offerings','Vegan options','bool', true, 50),
  ('serves_halal','Offerings','Halal options','bool', true, 55),
  ('serves_gluten_free','Offerings','Gluten-free options','bool', true, 57),
  ('serves_alcohol','Offerings','Serves alcohol','bool', false, 60),
  ('serves_coffee','Offerings','Great coffee','bool', false, 70),
  ('serves_cocktails','Offerings','Cocktails','bool', false, 80),
  ('serves_beer','Offerings','Beer','bool', false, 90),
  ('serves_wine','Offerings','Wine','bool', false, 100),
  ('organic_dishes','Offerings','Organic dishes','bool', false, 110),
  ('small_plates','Offerings','Small plates','bool', false, 120),

  -- Amenities
  ('free_wifi','Amenities','Free Wi-Fi','bool', true, 10),
  ('paid_wifi','Amenities','Paid Wi-Fi','bool', false, 15),
  ('restroom','Amenities','Restroom','bool', false, 20),
  ('outdoor_seating','Amenities','Outdoor seating','bool', true, 30),
  ('rooftop_seating','Amenities','Rooftop seating','bool', false, 35),
  ('gender_neutral_restroom','Amenities','Gender-neutral restroom','bool', false, 40),
  ('bar_onsite','Amenities','Bar onsite','bool', false, 50),
  ('air_conditioned','Amenities','Air conditioning','bool', false, 60),
  ('power_outlets','Amenities','Power outlets','bool', false, 70),

  -- Children
  ('good_for_kids','Children','Good for kids','bool', false, 10),
  ('kids_menu','Children','Kids'' menu','bool', false, 20),
  ('high_chairs','Children','High chairs','bool', false, 30),
  ('changing_table','Children','Baby changing table','bool', false, 40),
  ('playground','Children','Playground','bool', false, 50),

  -- Pets
  ('dogs_allowed','Pets','Dogs allowed','bool', false, 10),
  ('dogs_allowed_outside','Pets','Dogs allowed outside only','bool', false, 20),
  ('pet_friendly','Pets','Pet-friendly','bool', false, 30),
  ('water_bowls','Pets','Water bowls for dogs','bool', false, 40),

  -- Crowd
  ('crowd_family_friendly','Crowd','Family-friendly','bool', false, 10),
  ('crowd_lgbtq_friendly','Crowd','LGBTQ+ friendly','bool', false, 20),
  ('crowd_tourists','Crowd','Tourists','bool', false, 30),
  ('crowd_students','Crowd','University students','bool', false, 40),
  ('crowd_groups','Crowd','Groups','bool', false, 50),

  -- Dining options
  ('dining_breakfast','Dining options','Breakfast','bool', false, 10),
  ('dining_brunch','Dining options','Brunch','bool', false, 20),
  ('dining_lunch','Dining options','Lunch','bool', false, 30),
  ('dining_dinner','Dining options','Dinner','bool', false, 40),
  ('dining_dessert','Dining options','Dessert','bool', false, 50),
  ('dining_seating','Dining options','Seating','bool', false, 60),
  ('dining_catering','Dining options','Catering','bool', false, 70),
  ('dining_counter_service','Dining options','Counter service','bool', false, 80),
  ('dining_table_service','Dining options','Table service','bool', false, 90),

  -- Popular for
  ('popular_breakfast','Popular for','Breakfast','bool', false, 10),
  ('popular_lunch','Popular for','Lunch','bool', false, 20),
  ('popular_dinner','Popular for','Dinner','bool', false, 30),
  ('popular_solo_dining','Popular for','Solo dining','bool', false, 40),
  ('popular_working_alone','Popular for','Working alone','bool', false, 50),

  -- Highlights
  ('highlight_fast_service','Highlights','Fast service','bool', false, 10),
  ('highlight_great_cocktails','Highlights','Great cocktails','bool', false, 20),
  ('highlight_great_coffee','Highlights','Great coffee','bool', false, 30),
  ('highlight_live_music','Highlights','Live music','bool', false, 40),
  ('highlight_sports','Highlights','Sports on TV','bool', false, 50),
  ('highlight_fireplace','Highlights','Fireplace','bool', false, 60),

  -- Atmosphere
  ('casual_atmosphere','Atmosphere','Casual','bool', false, 10),
  ('cozy_atmosphere','Atmosphere','Cosy','bool', false, 20),
  ('trendy_atmosphere','Atmosphere','Trendy','bool', false, 30),
  ('romantic_atmosphere','Atmosphere','Romantic','bool', false, 40),
  ('upscale_atmosphere','Atmosphere','Upmarket','bool', false, 50),
  ('historic_atmosphere','Atmosphere','Historic','bool', false, 60),
  ('quiet_atmosphere','Atmosphere','Quiet','bool', false, 70),

  -- Planning
  ('accepts_reservations','Planning','Accepts reservations','bool', false, 10),
  ('reservations_required','Planning','Reservations required','bool', false, 20),
  ('appointment_required','Planning','Appointment required','bool', false, 30),
  ('good_for_groups','Planning','Good for groups','bool', false, 40),
  ('quick_visit','Planning','Good for a quick visit','bool', false, 50),
  ('walk_ins_welcome','Planning','Walk-ins welcome','bool', false, 60),

  -- Parking
  ('free_parking_lot','Parking','Free parking lot','bool', false, 10),
  ('free_street_parking','Parking','Free street parking','bool', false, 20),
  ('paid_parking_lot','Parking','Paid parking lot','bool', false, 30),
  ('paid_street_parking','Parking','Paid street parking','bool', false, 40),
  ('valet_parking','Parking','Valet parking','bool', false, 50),
  ('parking_garage','Parking','Parking garage','bool', false, 60),
  ('bike_parking','Parking','Bicycle parking','bool', false, 70),

  -- Payments
  ('accepts_credit_cards','Payments','Credit cards','bool', false, 10),
  ('accepts_debit_cards','Payments','Debit cards','bool', false, 20),
  ('accepts_nfc','Payments','NFC mobile payments','bool', false, 30),
  ('accepts_checks','Payments','Cheques','bool', false, 40),
  ('cash_only','Payments','Cash only','bool', false, 50),

  -- Health & safety
  ('mask_required','Health & safety','Mask required','bool', false, 10),
  ('staff_vaccinated','Health & safety','Staff fully vaccinated','bool', false, 20),
  ('temperature_check','Health & safety','Temperature check required','bool', false, 30),
  ('sanitising_between_visits','Health & safety','Sanitising between customers','bool', false, 40),
  ('staff_wear_masks','Health & safety','Staff wear masks','bool', false, 50),

  -- Recycling
  ('recycling_batteries','Recycling','Batteries','bool', false, 10),
  ('recycling_electronics','Recycling','Electronics','bool', false, 20),
  ('recycling_glass','Recycling','Glass bottles','bool', false, 30),
  ('recycling_paper','Recycling','Paper','bool', false, 40),
  ('recycling_plastic','Recycling','Plastic bottles','bool', false, 50),
  ('recycling_clothing','Recycling','Clothing','bool', false, 60)
on conflict (key) do nothing;

-- -----------------------------------------------------------------------------
-- Structured services: what a merchant ticks instead of typing.
-- -----------------------------------------------------------------------------
insert into public.category_services (category_id, name, sort_order)
select c.id, s.name, s.ord from public.categories c
join (values
  ('dentists','New patient exam',1),('dentists','Teeth cleaning',2),('dentists','Teeth whitening',3),
  ('dentists','Dental crown',4),('dentists','Filling',5),('dentists','Root canal',6),
  ('dentists','Emergency dental care',7),('dentists','Dental implant',8),
  ('barber-shops','Haircut',1),('barber-shops','Beard trim',2),('barber-shops','Hot towel shave',3),
  ('barber-shops','Kids'' haircut',4),('barber-shops','Hair colouring',5),
  ('plumbers','Leak repair',1),('plumbers','Drain unblocking',2),('plumbers','Boiler repair',3),
  ('plumbers','Toilet installation',4),('plumbers','Emergency plumbing',5),
  ('electricians','Wiring repair',1),('electricians','Lighting installation',2),
  ('electricians','Fuse box replacement',3),('electricians','EV charger installation',4),
  ('auto-repair','Oil change',1),('auto-repair','Brake repair',2),('auto-repair','Tyre replacement',3),
  ('auto-repair','Engine diagnostics',4),('auto-repair','Air conditioning service',5),
  ('nail-salons','Manicure',1),('nail-salons','Pedicure',2),('nail-salons','Gel nails',3),
  ('yoga-studios','Beginner class',1),('yoga-studios','Vinyasa class',2),('yoga-studios','Private session',3),
  ('physiotherapists','Initial assessment',1),('physiotherapists','Sports injury treatment',2),
  ('physiotherapists','Massage therapy',3)
) as s(slug, name, ord) on s.slug = c.slug
on conflict (category_id, name) do nothing;
