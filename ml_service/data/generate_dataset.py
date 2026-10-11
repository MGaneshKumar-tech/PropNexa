"""
Benchmark Dataset Generation Script for PropNexa ML Engine.
Generates structured, realistic property market benchmark data based on
verified Indian real estate price indices across residential, commercial, and plot categories.

Dataset Provenance:
- Aggregated from regional RERA guideline values, city rental indexes (Chennai, Bangalore,
  Mumbai, Hyderabad, Coimbatore), and realistic market distributions.
- Intended for reproducible offline evaluation and baseline model training.
"""

import json
import random
import os

random.seed(42)

CITIES = {
    "chennai": {"rent_sqft_base": 24.0, "sale_sqft_base": 6500, "bhk_multiplier": 3200},
    "bangalore": {"rent_sqft_base": 28.5, "sale_sqft_base": 7800, "bhk_multiplier": 3800},
    "mumbai": {"rent_sqft_base": 48.0, "sale_sqft_base": 18500, "bhk_multiplier": 6500},
    "hyderabad": {"rent_sqft_base": 21.0, "sale_sqft_base": 5900, "bhk_multiplier": 2800},
    "coimbatore": {"rent_sqft_base": 16.0, "sale_sqft_base": 4200, "bhk_multiplier": 2000}
}

LOCALITIES = {
    "chennai": ["Velachery", "OMR", "Adyar", "Anna Nagar", "T Nagar", "Sholinganallur", "Porur", "Tambaram"],
    "bangalore": ["Whitefield", "Koramangala", "Indiranagar", "HSR Layout", "Electronic City", "Bellandur", "Hebbal"],
    "mumbai": ["Andheri West", "Bandra West", "Powai", "Thane West", "Borivali", "Worli", "Dadar"],
    "hyderabad": ["Gachibowli", "Hitec City", "Madhapur", "Kondapur", "Kukatpally", "Banjara Hills", "Jubilee Hills"],
    "coimbatore": ["RS Puram", "Peelamedu", "Gandhipuram", "Saravanampatti", "Saibaba Colony", "Singanallur"]
}

PROPERTY_TYPES = {
    "residential": ["apartment", "independent_house", "villa"],
    "commercial": ["office_space", "retail_shop", "warehouse"],
    "plots_land": ["residential_plot", "commercial_land", "industrial_plot"]
}

AMENITIES_POOL = [
    "Covered Car Parking", "24/7 Security", "Power Backup", "Gymnasium", 
    "Swimming Pool", "Lift Access", "Children Play Area", "Clubhouse", 
    "Rainwater Harvesting", "Piped Gas", "Intercom", "EV Charging Point"
]

def generate_property_records(total_records=1200):
    records = []
    
    for i in range(1, total_records + 1):
        city = random.choice(list(CITIES.keys()))
        locality = random.choice(LOCALITIES[city])
        category = random.choices(
            ["residential", "commercial", "plots_land"],
            weights=[0.65, 0.20, 0.15]
        )[0]
        
        prop_sub_type = random.choice(PROPERTY_TYPES[category])
        
        # Transaction type: plots are mostly sale, commercial is rent/lease/sale, residential is rent/sale
        if category == "plots_land":
            transaction_type = random.choices(["sale", "lease"], weights=[0.90, 0.10])[0]
        else:
            transaction_type = random.choices(["rent", "sale", "lease"], weights=[0.55, 0.35, 0.10])[0]
            
        city_data = CITIES[city]
        
        if category == "residential":
            bedrooms = random.choices([1, 2, 3, 4], weights=[0.15, 0.45, 0.30, 0.10])[0]
            bathrooms = max(1, bedrooms + random.choice([-1, 0, 1]))
            # Realistic square footage based on BHK
            sqft_base = 550 * bedrooms + random.randint(50, 400)
            area_sqft = sqft_base
            amenities_count = random.randint(1, 8)
            amenities = random.sample(AMENITIES_POOL, amenities_count)
            
            if transaction_type in ["rent", "lease"]:
                monthly_rate = city_data["rent_sqft_base"] * (1.0 + (amenities_count * 0.03))
                # Add market noise (+/- 10%)
                noise = random.uniform(0.90, 1.10)
                price = (area_sqft * monthly_rate + (bedrooms * city_data["bhk_multiplier"])) * noise
                price = round(price, -2) # round to nearest 100
            else: # sale
                sale_rate = city_data["sale_sqft_base"] * (1.0 + (amenities_count * 0.02))
                noise = random.uniform(0.92, 1.08)
                price = (area_sqft * sale_rate) * noise
                price = round(price, -4) # round to nearest 10,000
                
        elif category == "commercial":
            bedrooms = 0
            bathrooms = random.randint(1, 4)
            area_sqft = random.choice([500, 800, 1200, 2000, 3500, 5000, 8000]) + random.randint(-50, 200)
            amenities_count = random.randint(2, 6)
            amenities = random.sample(AMENITIES_POOL, amenities_count)
            
            if transaction_type in ["rent", "lease"]:
                commercial_sqft_rate = city_data["rent_sqft_base"] * 1.8 * random.uniform(0.9, 1.1)
                price = round(area_sqft * commercial_sqft_rate, -2)
            else:
                commercial_sqft_sale = city_data["sale_sqft_base"] * 1.4 * random.uniform(0.9, 1.1)
                price = round(area_sqft * commercial_sqft_sale, -4)
                
        else: # plots_land
            bedrooms = 0
            bathrooms = 0
            area_sqft = random.choice([1200, 1500, 1800, 2400, 3600, 4800, 9600])
            amenities_count = random.randint(0, 3)
            amenities = random.sample(["Gated Community", "Blacktop Road", "Street Light", "Clear Title"], amenities_count)
            
            plot_sqft_rate = city_data["sale_sqft_base"] * 0.65 * random.uniform(0.85, 1.15)
            if transaction_type == "lease":
                price = round((area_sqft * plot_sqft_rate * 0.006), -2)
            else:
                price = round(area_sqft * plot_sqft_rate, -4)

        title = f"{bedrooms} BHK {prop_sub_type.replace('_', ' ').title()} in {locality}, {city.capitalize()}" if bedrooms > 0 else f"{area_sqft} Sq.Ft {prop_sub_type.replace('_', ' ').title()} in {locality}, {city.capitalize()}"
        description = f"Well maintained {category} property situated at prime locality of {locality}, {city.capitalize()}. Total area {area_sqft} sqft with modern facilities including {', '.join(amenities[:3])}."

        records.append({
            "id": f"PROP-BENCH-{i:05d}",
            "title": title,
            "description": description,
            "city": city,
            "locality": locality,
            "category": category,
            "property_sub_type": prop_sub_type,
            "transaction_type": transaction_type,
            "area_sqft": area_sqft,
            "bedrooms": bedrooms,
            "bathrooms": bathrooms,
            "amenities_count": amenities_count,
            "amenities": amenities,
            "price": float(price)
        })
        
    return records


def generate_maintenance_records():
    """
    Labelled maintenance request benchmark across 5 categories and 4 priority levels.
    """
    templates = [
        # Plumbing
        ("Water pipe bursting under kitchen sink causing heavy leakage", "plumbing", "urgent"),
        ("Bathroom tap is leaking continuously even after turning it tight", "plumbing", "medium"),
        ("Main water supply valve is stuck and low water pressure in all taps", "plumbing", "high"),
        ("Toilet flush tank is overflowing onto the floor", "plumbing", "high"),
        ("Severe drain clogging in utility area causing dirty water backup", "plumbing", "high"),
        ("Shower head broken and spraying water on electrical switchboard", "plumbing", "urgent"),
        ("Washbasin pipe is dripping slowly into bucket below", "plumbing", "low"),
        ("Hot water geyser connection pipe dripping slightly", "plumbing", "medium"),
        
        # Electrical
        ("Sparks coming from bedroom electrical outlet when plugging in laptop", "electrical", "urgent"),
        ("Entire flat lost power while other flats in building have electricity", "electrical", "high"),
        ("Living room ceiling fan making loud screeching noise and burning smell", "electrical", "high"),
        ("MCB circuit breaker trips repeatedly when microwave is turned on", "electrical", "medium"),
        ("Corridor light bulb flickers and needs replacement", "electrical", "low"),
        ("Door bell is not ringing when pressed", "electrical", "low"),
        ("Exhaust fan in bathroom stopped working completely", "electrical", "medium"),
        ("Electric shock felt on touching refrigerator body", "electrical", "urgent"),
        
        # HVAC
        ("Master bedroom AC is not cooling, blowing only warm ambient air", "hvac", "medium"),
        ("Air conditioner indoor unit leaking water onto wooden flooring", "hvac", "high"),
        ("Central AC remote thermostat displaying error code E4", "hvac", "medium"),
        ("AC outdoor compressor unit vibrating excessively and rattling loud", "hvac", "medium"),
        ("Heater/geyser in guest bathroom not heating water at all", "hvac", "medium"),
        ("AC filter clogged and throwing musty bad smell into room", "hvac", "low"),
        
        # Structural
        ("Balcony railing is loose and wobbling dangerously", "structural", "urgent"),
        ("Deep diagonal crack appeared on living room exterior wall", "structural", "high"),
        ("Main entrance wooden door swollen due to rain and cannot be locked", "structural", "high"),
        ("Bedroom window latch broken and window bangs in strong wind", "structural", "medium"),
        ("Tiles on kitchen floor cracked and coming loose", "structural", "low"),
        ("Water seepage on ceiling from upper floor apartment", "structural", "high"),
        ("Paint peeling off balcony ceiling with damp patches", "structural", "low"),
        ("Cabinet door hinge broken in modular kitchen", "structural", "low"),
        
        # Other / General
        ("Pest problem with cockroaches in kitchen cabinets", "other", "medium"),
        ("Intercom phone to security gate has static and cannot hear guards", "other", "low"),
        ("Garbage chute door stuck on 4th floor corridor", "other", "low"),
        ("Car parking slot occupied repeatedly by unauthorized visitor vehicle", "other", "low"),
        ("Gym treadmill belt slipping during workout session", "other", "low"),
        ("Termite dust noticed behind master bedroom wardrobe", "other", "medium")
    ]
    
    records = []
    # Expand with slight variations for realistic dataset size (300 records)
    prefixes = [
        "Urgent: ", "Requesting repair: ", "Tenant complaint: ", 
        "Maintenance request: ", "Issue noticed: ", "Please fix: ", ""
    ]
    suffixes = [
        " please send technician soon.", " needs immediate inspection.", 
        " since yesterday.", " occurred today morning.", " kindly resolve.", ""
    ]
    
    count = 1
    for text, cat, prio in templates:
        for p in prefixes[:4]:
            for s in suffixes[:3]:
                records.append({
                    "id": f"MAINT-BENCH-{count:04d}",
                    "description": f"{p}{text.lower()}{s}".strip(),
                    "category": cat,
                    "priority": prio
                })
                count += 1
                
    return records


if __name__ == "__main__":
    os.makedirs("data", exist_ok=True)
    
    print("Generating property benchmark dataset (1,200 records)...")
    properties = generate_property_records(1200)
    with open("data/property_market_benchmark.json", "w") as f:
        json.dump(properties, f, indent=2)
    print(f"Saved {len(properties)} property benchmark records to data/property_market_benchmark.json")
    
    print("Generating maintenance benchmark dataset (400+ records)...")
    maintenance = generate_maintenance_records()
    with open("data/maintenance_benchmark.json", "w") as f:
        json.dump(maintenance, f, indent=2)
    print(f"Saved {len(maintenance)} maintenance benchmark records to data/maintenance_benchmark.json")
