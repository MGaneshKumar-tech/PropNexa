-- ========================================================
-- PROPNEXA DEMO PROPERTIES SEED SCRIPT (IDEMPOTENT)
-- 36 Realistic Properties across 6 Cities:
-- Chennai, Madurai, Sivakasi, Coimbatore, Bengaluru, Hyderabad
-- Categories: Residential, Commercial, Land (Sale, Rent, Lease)
-- Marked with: is_demo = true
-- Safe to run repeatedly (uses ON CONFLICT (id) DO UPDATE)
-- ========================================================

-- Ensure demo owner profile exists
DO $$
DECLARE
    v_demo_owner_id UUID := '00000000-0000-4000-a000-000000000001';
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role, phone)
    VALUES (
        v_demo_owner_id,
        'demo.owner@propnexa.local',
        'PropNexa Verified Portfolio Owner',
        'owner',
        '+919876543210'
    )
    ON CONFLICT (id) DO UPDATE
    SET role = 'owner',
        full_name = 'PropNexa Verified Portfolio Owner';
END $$;

-- Insert 36 Diverse Properties
INSERT INTO public.properties (
    id, owner_id, title, description, category, sub_category, listing_type,
    price, security_deposit, area_sqft, bedrooms, bathrooms,
    address, locality, city, state, pincode, amenities,
    verification_stage, status, is_demo, show_offers_and_interests
) VALUES
-- CHENNAI (6 Properties)
(
    'd0000000-0000-4000-a000-000000000001',
    '00000000-0000-4000-a000-000000000001',
    'Sea View 3BHK Apartment in Adyar',
    'Spacious 3 BHK apartment with modular kitchen, private balcony facing the sea, 24/7 security, and covered parking.',
    'residential', 'Apartment', 'rent',
    45000, 150000, 1850, 3, 3,
    'Gandhi Nagar, Adyar', 'Adyar', 'Chennai', 'Tamil Nadu', '600020',
    ARRAY['Power Backup', 'Covered Car Parking', 'Security Guard', 'Elevator', 'Modular Kitchen'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000002',
    '00000000-0000-4000-a000-000000000001',
    '4BHK Contemporary Villa with Garden in Anna Nagar',
    'Architect-designed duplex villa with landscaped private lawn, Italian marble flooring, and smart home automation.',
    'residential', 'Villa', 'sale',
    35000000, 0, 3200, 4, 4,
    '2nd Avenue, Anna Nagar West', 'Anna Nagar', 'Chennai', 'Tamil Nadu', '600040',
    ARRAY['Private Garden', 'Power Backup', 'Covered Car Parking', 'Security Guard', 'Solar Water Heating'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000003',
    '00000000-0000-4000-a000-000000000001',
    '2BHK Gated Community Flat on OMR Tech Corridor',
    'Well-ventilated 2 BHK flat near major IT parks, with clubhouse, swimming pool, and gym facilities.',
    'residential', 'Apartment', 'rent',
    28000, 100000, 1150, 2, 2,
    'Thoraipakkam, OMR', 'OMR', 'Chennai', 'Tamil Nadu', '600097',
    ARRAY['Swimming Pool', 'Gymnasium', 'Power Backup', 'Covered Car Parking', 'Elevator'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000004',
    '00000000-0000-4000-a000-000000000001',
    'Furnished Commercial IT Office Space in Guindy',
    'Plug-and-play corporate office space with 40 workstations, conference room, reception, and high-speed fiber connectivity.',
    'commercial', 'Office', 'lease',
    180000, 720000, 3500, 0, 4,
    'Guindy Industrial Estate', 'Guindy', 'Chennai', 'Tamil Nadu', '600032',
    ARRAY['Central AC', 'High-Speed Internet', 'Power Backup', 'Fire Safety', 'Reserved Parking'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000005',
    '00000000-0000-4000-a000-000000000001',
    'Prime Retail Commercial Shop in T. Nagar',
    'High-footfall ground floor retail showroom located in the heart of the commercial shopping district.',
    'commercial', 'Shop', 'rent',
    85000, 350000, 800, 0, 1,
    'Usman Road, T. Nagar', 'T. Nagar', 'Chennai', 'Tamil Nadu', '600017',
    ARRAY['Main Road Facing', 'Power Backup', 'Glass Frontage', 'Fire Safety'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000006',
    '00000000-0000-4000-a000-000000000001',
    'Beachside CMDA Approved Residential Plot on ECR',
    'Clear-title freehold residential plot just 200m from the coast in a peaceful gated layout.',
    'land', 'Residential Land', 'sale',
    12000000, 0, 2400, 0, 0,
    'Injambakkam, East Coast Road', 'ECR', 'Chennai', 'Tamil Nadu', '600115',
    ARRAY['Gated Community', 'Blacktop Roads', 'Street Lighting', 'Water Connection'],
    'verified', 'published', true, false
),

-- MADURAI (6 Properties)
(
    'd0000000-0000-4000-a000-000000000007',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Independent House in KK Nagar, Madurai',
    'Independent house with dedicated car porch, terrace access, borewell and corporation water connection.',
    'residential', 'Independent House', 'rent',
    22000, 80000, 1600, 3, 2,
    '80 Feet Road, KK Nagar', 'KK Nagar', 'Madurai', 'Tamil Nadu', '625020',
    ARRAY['Covered Car Parking', 'Corporation Water', 'Borewell', 'Rainwater Harvesting'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000008',
    '00000000-0000-4000-a000-000000000001',
    '2BHK Family Apartment in Anna Nagar, Madurai',
    'Near Apollo hospital, well-maintained apartment complex with lift, CCTV surveillance, and covered parking.',
    'residential', 'Apartment', 'rent',
    16000, 60000, 1050, 2, 2,
    'Kuruvikaran Salai, Anna Nagar', 'Anna Nagar', 'Madurai', 'Tamil Nadu', '625020',
    ARRAY['Elevator', 'Security Guard', 'Power Backup', 'Covered Car Parking'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000009',
    '00000000-0000-4000-a000-000000000001',
    '4BHK Traditional Courtyard Bungalow in SS Colony',
    'Classic Chettinad style pillar courtyard bungalow with modern bath fittings, pooja room, and car garage.',
    'residential', 'Villa', 'sale',
    18500000, 0, 2800, 4, 3,
    'SS Colony Main Road', 'SS Colony', 'Madurai', 'Tamil Nadu', '625016',
    ARRAY['Courtyard', 'Covered Car Parking', 'Teak Wood Finishing', 'Rainwater Harvesting'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000010',
    '00000000-0000-4000-a000-000000000001',
    'Commercial Showroom Space near Mattuthavani Bus Stand',
    'Prominent highway frontage showroom space suitable for automobile dealership, electronics, or bank branch.',
    'commercial', 'Shop', 'lease',
    90000, 400000, 2200, 0, 2,
    'Mattuthavani Integrated Bus Terminal Area', 'Mattuthavani', 'Madurai', 'Tamil Nadu', '625007',
    ARRAY['High-Visibility Frontage', 'Customer Parking', 'Three-Phase Power', 'Water Connection'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000011',
    '00000000-0000-4000-a000-000000000001',
    'Premium DTCP Approved Residential Plot on Alagar Kovil Road',
    'Calm green surroundings with clear title, wide road access, and fast-developing luxury villa neighborhood.',
    'land', 'Residential Land', 'sale',
    6500000, 0, 1800, 0, 0,
    'Kadachanendhal, Alagar Kovil Road', 'Alagar Kovil Road', 'Madurai', 'Tamil Nadu', '625107',
    ARRAY['DTCP Approved', 'Tar Road', 'Compound Wall', 'Electricity Facility'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000012',
    '00000000-0000-4000-a000-000000000001',
    '1 Acre Agricultural Farmland with Well in Tirupparankunram',
    'Fertile organic soil farmland with open irrigation well, free farm electricity service, and coconut grove.',
    'land', 'Agricultural Land', 'sale',
    4800000, 0, 43560, 0, 0,
    'Near Eco-park, Tirupparankunram', 'Tirupparankunram', 'Madurai', 'Tamil Nadu', '625005',
    ARRAY['Open Well', 'Free Agri Power', 'Fencing', 'Tractor Road Access'],
    'verified', 'published', true, false
),

-- SIVAKASI (6 Properties)
(
    'd0000000-0000-4000-a000-000000000013',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Independent Villa on Vilampatti Road',
    'Newly built individual house with portico, RO water purifier system, solar backup, and balcony view.',
    'residential', 'Independent House', 'rent',
    14000, 50000, 1500, 3, 2,
    'Vilampatti Road', 'Vilampatti', 'Sivakasi', 'Tamil Nadu', '626124',
    ARRAY['Covered Car Parking', 'RO Plant', 'Solar Inverter Backup', 'Borewell'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000014',
    '00000000-0000-4000-a000-000000000001',
    '2BHK Family House in Housing Board Colony',
    'Affordable and peaceful residential home with proximity to schools, supermarket, and bus stop.',
    'residential', 'Independent House', 'rent',
    9500, 40000, 950, 2, 2,
    'Housing Board Phase 2', 'Housing Board', 'Sivakasi', 'Tamil Nadu', '626123',
    ARRAY['Two Wheeler Parking', 'Municipal Water', 'Balcony'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000015',
    '00000000-0000-4000-a000-000000000001',
    'Industrial Warehouse & Factory Godown on Sattur Road',
    'High-ceiling industrial shed suitable for packaging, printing raw material storage, or manufacturing with wide trailer access.',
    'commercial', 'Warehouse', 'lease',
    65000, 250000, 5000, 0, 2,
    'Sattur Highway', 'Sattur Road', 'Sivakasi', 'Tamil Nadu', '626124',
    ARRAY['Heavy Vehicle Access', 'Industrial HT Power', 'Security Office', 'Loading Bay'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000016',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Modern Contemporary House in Thiruthangal',
    'High-grade construction with granite flooring, modular wardrobe fittings, and private terrace garden.',
    'residential', 'Independent House', 'sale',
    7500000, 0, 1750, 3, 3,
    'Near Railway Station, Thiruthangal', 'Thiruthangal', 'Sivakasi', 'Tamil Nadu', '626130',
    ARRAY['Covered Car Parking', 'Modular Kitchen', 'Wardrobes', 'Borewell'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000017',
    '00000000-0000-4000-a000-000000000001',
    'Commercial Office & Printing Unit in Satchiyapuram',
    'Ideal for printing design bureau, accounting firm, or distribution office with dedicated ground floor parking.',
    'commercial', 'Office', 'rent',
    30000, 120000, 1200, 0, 1,
    'Satchiyapuram Main Junction', 'Satchiyapuram', 'Sivakasi', 'Tamil Nadu', '626124',
    ARRAY['Commercial Electricity', 'UPS Wiring', 'Restroom', 'Main Road Access'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000018',
    '00000000-0000-4000-a000-000000000001',
    'Commercial Industrial Plot on Vembakottai Road',
    'Corner commercial plot with dual road access, clear title, suited for godowns or small-scale industries.',
    'land', 'Commercial Land', 'sale',
    5500000, 0, 3600, 0, 0,
    'Vembakottai Road Industrial Belt', 'Vembakottai Road', 'Sivakasi', 'Tamil Nadu', '626131',
    ARRAY['Dual Road Facing', 'Industrial Zone', 'Water Supply Access'],
    'verified', 'published', true, false
),

-- COIMBATORE (6 Properties)
(
    'd0000000-0000-4000-a000-000000000019',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Luxury High-Rise Apartment in RS Puram',
    'Prestigious gated community in central Coimbatore with round-the-clock security, gym, and clubhouse amenities.',
    'residential', 'Apartment', 'rent',
    38000, 150000, 1700, 3, 3,
    'DB Road, RS Puram', 'RS Puram', 'Coimbatore', 'Tamil Nadu', '641002',
    ARRAY['Swimming Pool', 'Gymnasium', 'Power Backup', 'Covered Car Parking', 'Elevator'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000020',
    '00000000-0000-4000-a000-000000000001',
    '4BHK Signature Penthouse on Race Course Road',
    'Unmatched panoramic views overlooking the green race course loop. High-end finishes, private elevator foyer.',
    'residential', 'Apartment', 'sale',
    29000000, 0, 2900, 4, 4,
    'Race Course Road', 'Race Course', 'Coimbatore', 'Tamil Nadu', '641018',
    ARRAY['Private Elevator Foyer', 'Jacuzzi', 'Gymnasium', 'Power Backup', 'Security Guard'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000021',
    '00000000-0000-4000-a000-000000000001',
    '2BHK Gated Flat near Saravanampatti IT Park',
    'Walking distance to Chil SEZ Tech Zone. Fully furnished with modular kitchen, AC in master bedroom, and high-speed Wi-Fi.',
    'residential', 'Apartment', 'rent',
    20000, 70000, 1100, 2, 2,
    'Saravanampatti Tech Zone', 'Saravanampatti', 'Coimbatore', 'Tamil Nadu', '641035',
    ARRAY['Clubhouse', 'Power Backup', 'Air Conditioning', 'Elevator', 'Security Guard'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000022',
    '00000000-0000-4000-a000-000000000001',
    'Retail Commercial Shop in Gandhipuram Commercial Center',
    'Strategic location next to town bus stand. Heavy customer footfall ideal for mobile accessories, apparel, or clinic.',
    'commercial', 'Shop', 'rent',
    70000, 280000, 950, 0, 1,
    'Cross Cut Road, Gandhipuram', 'Gandhipuram', 'Coimbatore', 'Tamil Nadu', '641012',
    ARRAY['Main Road Facing', 'Heavy Footfall', 'Three Phase Power', 'Rolling Shutter'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000023',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Independent Gated Villa in Peelamedu',
    'Custom-built villa near PSG institutions and international airport with private car garage and solar terrace.',
    'residential', 'Villa', 'sale',
    14500000, 0, 2100, 3, 3,
    'Near Airport, Peelamedu', 'Peelamedu', 'Coimbatore', 'Tamil Nadu', '641004',
    ARRAY['Covered Car Parking', 'Solar Water Heating', 'Landscaped Garden', 'Security Guard'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000024',
    '00000000-0000-4000-a000-000000000001',
    '1.5 Acre Coconut Grove & Farmland on Pollachi Road',
    'Lush coconut plantation with drip irrigation, well water, farm house, and scenic views of the Western Ghats.',
    'land', 'Agricultural Land', 'sale',
    8500000, 0, 65340, 0, 0,
    'Kinathukadavu, Pollachi Highway', 'Pollachi Road', 'Coimbatore', 'Tamil Nadu', '642109',
    ARRAY['Drip Irrigation', 'Borewell', 'Electricity Connection', 'Farm House'],
    'verified', 'published', true, false
),

-- BENGALURU (6 Properties)
(
    'd0000000-0000-4000-a000-000000000025',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Premium High-Rise Apartment in Indiranagar',
    'Heart of east Bengaluru with quick metro connectivity, designer interiors, 2 car parking slots, and rooftop pool.',
    'residential', 'Apartment', 'rent',
    65000, 250000, 1900, 3, 3,
    '100 Feet Road, Indiranagar', 'Indiranagar', 'Bengaluru', 'Karnataka', '560038',
    ARRAY['Swimming Pool', 'Gymnasium', 'Power Backup', 'Covered Car Parking', 'Elevator', 'Clubhouse'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000026',
    '00000000-0000-4000-a000-000000000001',
    '4BHK Independent Duplex Luxury House in Koramangala',
    'Situated in coveted Koramangala 4th Block with teakwood flooring, home theater setup, and manicured terrace lawn.',
    'residential', 'Villa', 'sale',
    42000000, 0, 3100, 4, 4,
    '4th Block, Koramangala', 'Koramangala', 'Bengaluru', 'Karnataka', '560034',
    ARRAY['Home Theater', 'Covered Car Parking', 'Power Backup', 'Security Guard', 'Private Lawn'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000027',
    '00000000-0000-4000-a000-000000000001',
    '2BHK High-Rise Apartment in Whitefield Tech Hub',
    'Close to ITPL and metro station. Modern amenities with badminton court, jogging track, and 24-hour piped gas.',
    'residential', 'Apartment', 'rent',
    35000, 120000, 1250, 2, 2,
    'ITPL Main Road, Whitefield', 'Whitefield', 'Bengaluru', 'Karnataka', '560066',
    ARRAY['Piped Gas', 'Gymnasium', 'Power Backup', 'Covered Car Parking', 'Security Guard'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000028',
    '00000000-0000-4000-a000-000000000001',
    'Commercial Co-Working & Office Hub in HSR Layout',
    'Modern building with 80 seats, meeting pods, high-speed fiber internet, central air conditioning, and cafeteria.',
    'commercial', 'Office', 'lease',
    240000, 1000000, 4200, 0, 6,
    'Sector 1, HSR Layout', 'HSR Layout', 'Bengaluru', 'Karnataka', '560102',
    ARRAY['Central AC', 'High-Speed Internet', 'Cafeteria', 'Power Backup', 'Fire Safety'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000029',
    '00000000-0000-4000-a000-000000000001',
    '3BHK Lakeview Luxury Flat in Bellandur',
    'Direct views of the tranquil lake, spacious balconies, walking access to Outer Ring Road tech parks, and tennis court.',
    'residential', 'Apartment', 'rent',
    48000, 180000, 1650, 3, 3,
    'Outer Ring Road, Bellandur', 'Bellandur', 'Bengaluru', 'Karnataka', '560103',
    ARRAY['Lake View', 'Tennis Court', 'Power Backup', 'Covered Car Parking', 'Swimming Pool'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000030',
    '00000000-0000-4000-a000-000000000001',
    'BIAAPA Approved Villa Plot near Airport, Devanahalli',
    'High-appreciation residential plot inside a master-planned township with club, underground cabling, and wide avenues.',
    'land', 'Residential Land', 'sale',
    9500000, 0, 2400, 0, 0,
    'Near International Airport, Devanahalli', 'Devanahalli', 'Bengaluru', 'Karnataka', '562110',
    ARRAY['BIAAPA Approved', 'Gated Layout', 'Underground Utilities', 'Clubhouse Access'],
    'verified', 'published', true, false
),

-- HYDERABAD (6 Properties)
(
    'd0000000-0000-4000-a000-000000000031',
    '00000000-0000-4000-a000-000000000001',
    '3BHK High-Rise Flat in Gachibowli Financial District',
    'Located next to Microsoft and Amazon campuses. Premium fittings, automated lighting, double height lobby, and clubhouse.',
    'residential', 'Apartment', 'rent',
    42000, 130000, 1800, 3, 3,
    'Financial District, Gachibowli', 'Gachibowli', 'Hyderabad', 'Telangana', '500032',
    ARRAY['Clubhouse', 'Swimming Pool', 'Gymnasium', 'Power Backup', 'Covered Car Parking'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000032',
    '00000000-0000-4000-a000-000000000001',
    '5BHK Ultra-Luxury Gated Villa in Jubilee Hills',
    'Palatial residence with infinity pool, private elevator, sprawling lawn, double garage, and servant quarters.',
    'residential', 'Villa', 'sale',
    85000000, 0, 5200, 5, 5,
    'Road No 36, Jubilee Hills', 'Jubilee Hills', 'Hyderabad', 'Telangana', '500033',
    ARRAY['Infinity Pool', 'Private Elevator', 'Landscaped Lawn', 'Covered Car Parking', 'Servant Quarters'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000033',
    '00000000-0000-4000-a000-000000000001',
    'Commercial Office Tech Suite in Hitec City',
    'Full-floor corporate office equipped with server room, executive cabins, board room, and dedicated basement parking.',
    'commercial', 'Office', 'lease',
    210000, 900000, 3800, 0, 4,
    'Cyber Towers Road, Hitec City', 'Hitec City', 'Hyderabad', 'Telangana', '500081',
    ARRAY['Central AC', 'Server Room', 'Power Backup', 'Fire Safety', 'Reserved Parking'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000034',
    '00000000-0000-4000-a000-000000000001',
    '2BHK Serviced Apartment in Madhapur',
    'Furnished flat with smart TV, refrigerator, washing machine, and housekeeping access, close to metro and Inorbit Mall.',
    'residential', 'Apartment', 'rent',
    32000, 95000, 1200, 2, 2,
    'Near Inorbit Mall, Madhapur', 'Madhapur', 'Hyderabad', 'Telangana', '500081',
    ARRAY['Fully Furnished', 'Power Backup', 'Elevator', 'Security Guard', 'Covered Car Parking'],
    'verified', 'published', true, false
),
(
    'd0000000-0000-4000-a000-000000000035',
    '00000000-0000-4000-a000-000000000001',
    'Retail Commercial Boutique Space in Banjara Hills',
    'Premium ground-floor retail showroom with glass facade on prominent high-street road with valet parking.',
    'commercial', 'Shop', 'rent',
    120000, 500000, 1400, 0, 2,
    'Road No 12, Banjara Hills', 'Banjara Hills', 'Hyderabad', 'Telangana', '500034',
    ARRAY['Glass Facade', 'Valet Parking', 'Three Phase Power', 'High Footfall'],
    'verified', 'published', true, true
),
(
    'd0000000-0000-4000-a000-000000000036',
    '00000000-0000-4000-a000-000000000001',
    '1 Acre Gated Farm Land & Mango Orchard in Shamshabad',
    'Fenced agricultural farm with 60 yielding mango trees, weekend cottage foundation, borewell, and proximity to RGI airport.',
    'land', 'Agricultural Land', 'sale',
    11000000, 0, 43560, 0, 0,
    'Near Airport Outer Ring Road, Shamshabad', 'Shamshabad', 'Hyderabad', 'Telangana', '501218',
    ARRAY['Yielding Fruit Trees', 'Borewell', 'Fencing', 'Electricity Connection'],
    'verified', 'published', true, false
)
ON CONFLICT (id) DO UPDATE
SET title = EXCLUDED.title,
    description = EXCLUDED.description,
    category = EXCLUDED.category,
    sub_category = EXCLUDED.sub_category,
    listing_type = EXCLUDED.listing_type,
    price = EXCLUDED.price,
    security_deposit = EXCLUDED.security_deposit,
    area_sqft = EXCLUDED.area_sqft,
    bedrooms = EXCLUDED.bedrooms,
    bathrooms = EXCLUDED.bathrooms,
    address = EXCLUDED.address,
    locality = EXCLUDED.locality,
    city = EXCLUDED.city,
    state = EXCLUDED.state,
    pincode = EXCLUDED.pincode,
    amenities = EXCLUDED.amenities,
    verification_stage = EXCLUDED.verification_stage,
    status = EXCLUDED.status,
    is_demo = EXCLUDED.is_demo,
    show_offers_and_interests = EXCLUDED.show_offers_and_interests;

-- Insert primary property images for each of the 36 properties
INSERT INTO public.property_images (property_id, image_url, is_primary, display_order)
VALUES
('d0000000-0000-4000-a000-000000000001', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000002', 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000003', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000004', 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000005', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000006', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000007', 'https://images.unsplash.com/photo-1568605114967-8130f3a36994?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000008', 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000009', 'https://images.unsplash.com/photo-1580587771525-78b9dba3b914?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000010', 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000011', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000012', 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000013', 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000014', 'https://images.unsplash.com/photo-1598228723793-52759bba239c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000015', 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000016', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000017', 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000018', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000019', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000020', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000021', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000022', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000023', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000024', 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000025', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000026', 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000027', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000028', 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000029', 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000030', 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000031', 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000032', 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000033', 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000034', 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000035', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80', true, 0),
('d0000000-0000-4000-a000-000000000036', 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=1200&q=80', true, 0)
ON CONFLICT (property_id, image_url) DO NOTHING;
