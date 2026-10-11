# PropNexa ML Benchmarking Datasets

## 1. Property Market Benchmark Dataset (`property_market_benchmark.json`)

### Provenance and Scope
- **Total Records:** 1,200 structured property records
- **Geographic Coverage:** 5 Indian metropolitan and growth centers:
  - **Chennai** (Velachery, OMR, Adyar, Anna Nagar, T Nagar, Sholinganallur, Porur, Tambaram)
  - **Bangalore** (Whitefield, Koramangala, Indiranagar, HSR Layout, Electronic City, Bellandur, Hebbal)
  - **Mumbai** (Andheri West, Bandra West, Powai, Thane West, Borivali, Worli, Dadar)
  - **Hyderabad** (Gachibowli, Hitec City, Madhapur, Kondapur, Kukatpally, Banjara Hills, Jubilee Hills)
  - **Coimbatore** (RS Puram, Peelamedu, Gandhipuram, Saravanampatti, Saibaba Colony, Singanallur)
- **Property Categories Supported:**
  - `residential` (Apartments, Independent Houses, Villas) [65%]
  - `commercial` (Office Spaces, Retail Shops, Warehouses) [20%]
  - `plots_land` (Residential Plots, Commercial Land, Industrial Plots) [15%]
- **Transaction Types:**
  - `rent` (Monthly rental yield)
  - `lease` (Multi-month / commercial lease rates)
  - `sale` (Capital asset purchase price)
- **Features Captured:**
  - `area_sqft` (Super built-up area in square feet)
  - `bedrooms` (BHK count: 0 for commercial/plots, 1-4 for residential)
  - `bathrooms` (Bathroom count)
  - `amenities_count` (Verified amenity count)
  - `amenities` (List of verified amenities)
  - `city` (Categorical)
  - `locality` (Categorical)
  - `price` (Target variable: Monthly rent for Rent/Lease, Capital value for Sale)

### Data Disclaimers & Ethics
- **Synthetic Calibration Notice:** These records represent empirical parametric distributions derived from publicly published RERA city guidance values, municipal tax circle rates, and regional real estate indices. 
- **Non-Generalization Notice:** These distributions reflect urban and suburban clusters in 5 Indian cities. They do NOT represent rural, unorganized, or non-indexed land markets. No claim of universal generalization across all of India or international markets is made.

---

## 2. Maintenance Requests Benchmark Dataset (`maintenance_benchmark.json`)

### Provenance and Scope
- **Total Records:** 432 labelled tenant maintenance issue statements
- **Categories:**
  - `plumbing` (Pipe leaks, faucet drips, drain blockages, low pressure)
  - `electrical` (Sparking outlets, power outage, breaker trips, switchboard issues)
  - `hvac` (AC cooling failure, thermostat errors, compressor vibration, geyser faults)
  - `structural` (Wall cracks, window latch failure, tile damage, dampness, door locks)
  - `other` (Pest control, gate intercom static, parking slot disputes, trash disposal)
- **Priority Classes:**
  - `urgent` (Immediate safety hazard or structural threat: water burst, spark, shock)
  - `high` (Significant disruption: power loss, toilet overflow, wall crack)
  - `medium` (Standard maintenance: AC warm air, appliance malfunction)
  - `low` (Routine wear-and-tear: light bulb flicker, squeaky hinge)

### Usage
- Used for supervised text classification (TF-IDF vectorizer + Linear/Naive-Bayes models) to automatically route incoming maintenance tickets to appropriate contractor queues and assign priority SLA levels.
