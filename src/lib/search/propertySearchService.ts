import { createClient as createPublicSupabaseClient } from '@supabase/supabase-js'
import type { ExtractedPropertyRequirement } from './nlRequirementExtractor.ts'

function isVideoUrl(url?: string | null): boolean {
  if (!url) return false
  const clean = url.split('?')[0].toLowerCase()
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m4v')
}

export interface UnifiedPropertyItem {
  id: string
  owner_id: string
  title: string
  description: string
  category: string
  sub_category: string
  listing_type: 'sale' | 'rent' | 'lease'
  price: number
  security_deposit: number | null
  area_sqft: number | null
  carpet_area: number | null
  bedrooms: number | null
  bathrooms: number | null
  balconies: number | null
  floor_number: number | null
  total_floors: number | null
  furnishing: string | null
  parking: string | null
  building_age: string | null
  landmark: string | null
  address: string
  city: string
  locality: string
  state: string
  pincode: string
  amenities: string[]
  status: string
  verification_stage: string
  expires_at: string | null
  is_featured: boolean
  is_demo: boolean
  show_offers_and_interests: boolean
  created_at: string
  image_url: string
}

export type MatchTier = 'exact' | 'strong' | 'alternative'

export interface RankedPropertyMatch {
  property: UnifiedPropertyItem
  tier: MatchTier
  score: number
  matchedReasons: string[]
  partialReasons: string[]
  missingOrUnconfirmed: string[]
  differences: string[]
  explanation: string
  criteriaScores: {
    location: number
    budget: number
    propertyType: number
    bedrooms: number
    amenities: number
  }
}

export interface TieredSearchResult {
  extracted: ExtractedPropertyRequirement
  hasExactMatch: boolean
  noExactMatchMessage: string | null
  exactMatches: RankedPropertyMatch[]
  strongMatches: RankedPropertyMatch[]
  relatedAlternatives: RankedPropertyMatch[]
  totalEvaluated: number
}

const CITY_SYNONYMS: Record<string, string[]> = {
  bengaluru: ['bengaluru', 'bangalore', 'blr'],
  bangalore: ['bengaluru', 'bangalore', 'blr'],
  ooty: ['ooty', 'udhagamandalam', 'ootacamund', 'nilgiris'],
  trichy: ['trichy', 'tiruchirappalli', 'tiruchirapalli'],
  thiruvananthapuram: ['thiruvananthapuram', 'trivandrum'],
  kochi: ['kochi', 'cochin', 'ernakulam'],
  coimbatore: ['coimbatore', 'kovai'],
}

function norm(v?: string | null): string {
  return (v || '').trim().toLowerCase()
}

export type CanonicalSubtype =
  | 'independent_house'
  | 'apartment'
  | 'villa'
  | 'studio'
  | 'residential_land'
  | 'commercial_land'
  | 'agricultural_land'
  | 'commercial_shop'
  | 'showroom'
  | 'office_space'
  | 'warehouse'
  | 'farmhouse'
  | 'guest_house'
  | 'penthouse'
  | 'pg'
  | 'commercial_building'

export function normalizeSubtypeKey(
  category?: string | null,
  subCategory?: string | null
): CanonicalSubtype | null {
  const s = norm(subCategory)
  const c = norm(category)
  if (!s) return null

  if (/\b(commercial\s+land|commercial\s+plot|industrial\s+land|industrial\s+plot)\b/.test(s)) return 'commercial_land'
  if (/\b(agricultural|farm\s*land)\b/.test(s)) return 'agricultural_land'
  if (/\b(residential\s+land|residential\s+plot|housing\s+plot|villa\s+plot)\b/.test(s)) return 'residential_land'
  if (s === 'plot' || s === 'land' || (c === 'land' && s.includes('plot'))) return 'residential_land'

  if (/\bfarm\s*house\b/.test(s)) return 'farmhouse'
  if (/\bguest\s*house\b/.test(s)) return 'guest_house'
  if (/\bpenthouse\b/.test(s)) return 'penthouse'
  if (/\bstudio\b/.test(s)) return 'studio'
  if (/\b(villa|bungalow|cottage)\b/.test(s)) return 'villa'
  if (/\b(independent\s+house|individual\s+house|standalone\s+house|row\s+house|house)\b/.test(s)) return 'independent_house'
  if (/\b(apartment|flat|condo)\b/.test(s)) return 'apartment'

  if (/\bshowroom\b/.test(s)) return 'showroom'
  if (/\b(commercial\s+building)\b/.test(s)) return 'commercial_building'
  if (/\b(shop|retail|store|boutique)\b/.test(s)) return 'commercial_shop'
  if (/\b(office|workspace|coworking|it\s+space)\b/.test(s)) return 'office_space'
  if (/\b(warehouse|godown|industrial\s+shed|storage)\b/.test(s)) return 'warehouse'
  if (/\b(pg|hostel)\b/.test(s)) return 'pg'

  return null
}

const DB_SUBCATEGORY_ALIASES: Record<CanonicalSubtype, string[]> = {
  independent_house: ['Independent House', 'House'],
  apartment: ['Apartment', 'Flat'],
  villa: ['Villa'],
  studio: ['Studio'],
  residential_land: ['Residential Plot', 'Residential Land', 'Plot'],
  commercial_land: ['Commercial Land', 'Commercial Plot'],
  agricultural_land: ['Agricultural Land'],
  commercial_shop: ['Commercial Shop', 'Shop'],
  showroom: ['Showroom'],
  office_space: ['Office Space', 'Office'],
  warehouse: ['Warehouse'],
  farmhouse: ['Farmhouse'],
  guest_house: ['Guest House'],
  penthouse: ['Penthouse'],
  pg: ['PG Accommodation'],
  commercial_building: ['Commercial Building'],
}

export function getDbSubCategoryAliases(reqPropertyType?: string | null, reqCategory?: string | null): string[] {
  const key = normalizeSubtypeKey(reqCategory, reqPropertyType)
  if (!key) return []
  return DB_SUBCATEGORY_ALIASES[key] || []
}

export function matchesRequestedCategoryAndType(
  propCategory?: string | null,
  propSubCategory?: string | null,
  reqCategory?: string | null,
  reqPropertyType?: string | null
): { categoryMatch: boolean; typeExact: boolean } {
  const pc = norm(propCategory)
  const rc = norm(reqCategory)
  const reqKey = normalizeSubtypeKey(reqCategory, reqPropertyType)
  const propKey = normalizeSubtypeKey(propCategory, propSubCategory)

  // Warehouse may be filed under either 'other' or 'commercial' by an owner
  if (reqKey === 'warehouse') {
    const isWh = propKey === 'warehouse'
    return { categoryMatch: isWh, typeExact: isWh }
  }

  let categoryMatch = true
  if (rc) {
    categoryMatch = pc === rc
  }

  if (!reqPropertyType) {
    return { categoryMatch, typeExact: categoryMatch }
  }

  if (reqKey && propKey) {
    const typeExact = propKey === reqKey
    return {
      categoryMatch: categoryMatch && typeExact,
      typeExact,
    }
  }

  const ps = norm(propSubCategory)
  const rt = norm(reqPropertyType)
  const typeExact = Boolean(ps && rt && (ps === rt || ps.includes(rt) || rt.includes(ps)))
  return { categoryMatch: categoryMatch && typeExact, typeExact }
}

function cityMatches(propCity: string, reqCity?: string): boolean {
  if (!reqCity) return true
  const pc = norm(propCity)
  const rc = norm(reqCity)
  if (!pc || !rc) return false
  if (pc === rc || pc.includes(rc) || rc.includes(pc)) return true
  const group = CITY_SYNONYMS[rc] || CITY_SYNONYMS[pc]
  return Boolean(group && group.includes(pc) && group.includes(rc))
}

function normalizeAmenities(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x).trim()).filter(Boolean)
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed.map((x) => String(x).trim()).filter(Boolean)
    } catch {
      return raw.split(',').map((s) => s.trim()).filter(Boolean)
    }
  }
  return []
}

function formatInr(amount: number): string {
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`
  return `₹${Math.round(amount).toLocaleString('en-IN')}`
}

let catalogCache: { items: UnifiedPropertyItem[]; expiresAtMs: number; fetchedLimit: number } | null = null
let inFlightCatalogPromise: Promise<UnifiedPropertyItem[]> | null = null

export function invalidatePublishedPropertiesCache(): void {
  catalogCache = null
}

function filterValidNonExpired(items: UnifiedPropertyItem[], limit: number): UnifiedPropertyItem[] {
  const nowMs = Date.now()
  return items
    .filter((item) => !item.expires_at || Date.parse(item.expires_at) > nowMs)
    .slice(0, limit)
}

export async function fetchAllEligiblePublishedProperties(limit = 500): Promise<UnifiedPropertyItem[]> {
  if (
    catalogCache &&
    catalogCache.expiresAtMs > Date.now() &&
    catalogCache.fetchedLimit >= limit
  ) {
    return filterValidNonExpired(catalogCache.items, limit)
  }

  if (inFlightCatalogPromise) {
    const sharedItems = await inFlightCatalogPromise
    return filterValidNonExpired(sharedItems, limit)
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    'placeholder-key'

  const fetchLimit = Math.max(limit, 500)
  inFlightCatalogPromise = (async () => {
    const supabase = createPublicSupabaseClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data, error } = await supabase
      .from('properties')
      .select(`
        id,
        owner_id,
        title,
        description,
        category,
        sub_category,
        listing_type,
        price,
        security_deposit,
        area_sqft,
        carpet_area,
        bedrooms,
        bathrooms,
        balconies,
        floor_number,
        total_floors,
        furnishing,
        parking,
        building_age,
        landmark,
        address,
        locality,
        city,
        state,
        pincode,
        amenities,
        status,
        verification_stage,
        expires_at,
        is_featured,
        is_demo,
        show_offers_and_interests,
        created_at,
        property_images (
          image_url,
          is_primary,
          display_order
        )
      `)
      .eq('status', 'published')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .limit(fetchLimit)

    if (error) {
      throw new Error(`Failed loading published properties: ${error.message}`)
    }

    const mapped = (data || []).map((p: any) => {
      const mediaRows = Array.isArray(p.property_images) ? p.property_images : []
      const photos = mediaRows
        .filter((img: any) => img?.image_url && !isVideoUrl(img.image_url))
        .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))
      const coverImg = photos.find((img: any) => img.is_primary)?.image_url || photos[0]?.image_url || ''

      return {
        id: p.id,
        owner_id: p.owner_id,
        title: p.title,
        description: p.description || '',
        category: p.category,
        sub_category: p.sub_category || '',
        listing_type: p.listing_type,
        price: Number(p.price),
        security_deposit: p.security_deposit != null ? Number(p.security_deposit) : null,
        area_sqft: typeof p.area_sqft === 'number' && p.area_sqft > 0 ? p.area_sqft : null,
        carpet_area: typeof p.carpet_area === 'number' && p.carpet_area > 0 ? p.carpet_area : null,
        bedrooms: typeof p.bedrooms === 'number' && p.bedrooms > 0 ? p.bedrooms : null,
        bathrooms: typeof p.bathrooms === 'number' && p.bathrooms > 0 ? p.bathrooms : null,
        balconies: typeof p.balconies === 'number' ? p.balconies : null,
        floor_number: typeof p.floor_number === 'number' ? p.floor_number : null,
        total_floors: typeof p.total_floors === 'number' ? p.total_floors : null,
        furnishing: p.furnishing || null,
        parking: p.parking || null,
        building_age: p.building_age || null,
        landmark: p.landmark || null,
        address: p.address || '',
        city: p.city || '',
        locality: p.locality || '',
        state: p.state || '',
        pincode: p.pincode || '',
        amenities: normalizeAmenities(p.amenities),
        status: p.status,
        verification_stage: p.verification_stage || 'identity_checked',
        expires_at: p.expires_at || null,
        is_featured: Boolean(p.is_featured),
        is_demo: Boolean(p.is_demo),
        show_offers_and_interests: Boolean(p.show_offers_and_interests),
        created_at: p.created_at,
        image_url: coverImg,
      }
    })

    catalogCache = {
      items: mapped,
      expiresAtMs: Date.now() + 20_000,
      fetchedLimit: fetchLimit,
    }
    return mapped
  })()

  try {
    const freshItems = await inFlightCatalogPromise
    return filterValidNonExpired(freshItems, limit)
  } finally {
    inFlightCatalogPromise = null
  }
}

export function evaluateAndClassifyMatches(
  properties: UnifiedPropertyItem[],
  req: ExtractedPropertyRequirement
): TieredSearchResult {
  const exactMatches: RankedPropertyMatch[] = []
  const strongMatches: RankedPropertyMatch[] = []
  const relatedAlternatives: RankedPropertyMatch[] = []

  for (const prop of properties) {
    const matchedReasons: string[] = []
    const partialReasons: string[] = []
    const missingOrUnconfirmed: string[] = []
    const differences: string[] = []

    const textCorpus = `${prop.title} ${prop.description} ${prop.address} ${prop.landmark || ''} ${prop.parking || ''} ${prop.amenities.join(' ')}`.toLowerCase()
    const amenitiesLower = prop.amenities.map((a) => a.toLowerCase())

    // 1. Transaction Purpose
    let purposeMatch = true
    if (req.transaction_type) {
      purposeMatch = norm(prop.listing_type) === norm(req.transaction_type)
      if (purposeMatch) matchedReasons.push(`For ${prop.listing_type}`)
      else differences.push(`Listed for ${prop.listing_type} instead of ${req.transaction_type}`)
    }

    // 2. Strict Category & Sub-category Matching (Residential vs Commercial vs Land + House vs Apartment vs Villa)
    const { categoryMatch, typeExact } = matchesRequestedCategoryAndType(
      prop.category,
      prop.sub_category,
      req.category,
      req.property_type
    )
    let typeScore = 100
    if (req.category || req.property_type) {
      if (!categoryMatch) {
        typeScore = 0
        differences.push(`${prop.sub_category || prop.category} (${prop.category}) instead of ${req.property_type || req.category}`)
      } else if (req.property_type) {
        typeScore = 100
        matchedReasons.push(`Matches ${prop.sub_category || req.property_type}`)
      } else {
        typeScore = 100
        matchedReasons.push(`${prop.sub_category || prop.category} (${prop.category})`)
      }
    }

    // 3. Location, State & Locality
    let locExact = true
    let locScore = 100
    if (req.state && !req.city) {
      const ps = norm(prop.state)
      const rs = norm(req.state)
      if (ps === rs || ps.includes(rs) || rs.includes(ps)) {
        locScore = 100
        matchedReasons.push(`In ${prop.city}, ${prop.state}`)
      } else {
        locScore = 0
        locExact = false
        differences.push(`Located in ${prop.state || prop.city} instead of ${req.state}`)
      }
    } else if (req.city) {
      if (cityMatches(prop.city, req.city)) {
        if (req.locality) {
          const pl = norm(prop.locality)
          const rl = norm(req.locality)
          if (pl === rl || pl.includes(rl) || rl.includes(pl)) {
            locScore = 100
            matchedReasons.push(`In ${prop.locality}, ${prop.city}`)
          } else {
            locScore = 70
            locExact = false
            partialReasons.push(`In ${prop.city} (locality: ${prop.locality || 'Unspecified'})`)
            differences.push(`Locality is ${prop.locality || 'other area'} instead of ${req.locality}`)
          }
        } else {
          locScore = 100
          matchedReasons.push(`Located in ${prop.city}`)
        }
      } else {
        locScore = 0
        locExact = false
        differences.push(`Located in ${prop.city} instead of ${req.city}`)
      }
    }

    // 4. Budget
    let budgetExact = true
    let budgetNear = true
    let budgetScore = 100
    if (req.max_budget !== undefined) {
      if (prop.price <= req.max_budget) {
        if (req.min_budget && prop.price < req.min_budget) {
          budgetScore = 80
          budgetExact = false
          differences.push(`Priced at ${formatInr(prop.price)}, below requested min ${formatInr(req.min_budget)}`)
        } else {
          budgetScore = 100
          matchedReasons.push(`Within budget (${formatInr(prop.price)} ≤ ${formatInr(req.max_budget)})`)
        }
      } else {
        budgetExact = false
        const overRatio = (prop.price - req.max_budget) / req.max_budget
        if (overRatio <= 0.25) {
          budgetNear = true
          budgetScore = Math.max(45, Math.round(100 - overRatio * 200))
          differences.push(
            `${formatInr(prop.price - req.max_budget)} above your ${formatInr(req.max_budget)} budget (${formatInr(prop.price)})`
          )
        } else {
          budgetNear = false
          budgetScore = Math.max(0, Math.round(35 - overRatio * 25))
          differences.push(`Exceeds your ${formatInr(req.max_budget)} limit (listed at ${formatInr(prop.price)})`)
        }
      }
    }

    // 5. Bedrooms (missing bedroom MUST NOT be treated as a confirmed match)
    let bedroomsExact = true
    let bedroomsScore = 100
    if (req.bedrooms !== undefined && req.bedrooms > 0) {
      if (prop.bedrooms === null) {
        bedroomsExact = false
        bedroomsScore = 0
        missingOrUnconfirmed.push('Bedroom count not specified on listing')
        differences.push('Bedroom count is missing on this listing')
      } else if (prop.bedrooms === req.bedrooms) {
        bedroomsScore = 100
        matchedReasons.push(`${prop.bedrooms} Bedrooms`)
      } else if (prop.bedrooms > req.bedrooms && prop.bedrooms - req.bedrooms === 1) {
        bedroomsExact = false
        bedroomsScore = 80
        partialReasons.push(`${prop.bedrooms} BHK (1 more than ${req.bedrooms} BHK)`)
        differences.push(`${prop.bedrooms} BHK instead of ${req.bedrooms} BHK`)
      } else if (Math.abs(prop.bedrooms - req.bedrooms) === 1) {
        bedroomsExact = false
        bedroomsScore = 65
        differences.push(`${prop.bedrooms} BHK instead of ${req.bedrooms} BHK`)
      } else {
        bedroomsExact = false
        bedroomsScore = 20
        differences.push(`${prop.bedrooms} BHK instead of ${req.bedrooms} BHK`)
      }
    }

    // 5b. Bathrooms (missing bathroom count MUST NOT be confirmed)
    let bathroomsExact = true
    if (req.bathrooms !== undefined && req.bathrooms > 0) {
      if (prop.bathrooms === null) {
        bathroomsExact = false
        missingOrUnconfirmed.push('Bathroom count not specified on listing')
        differences.push('Bathroom count is missing on this listing')
      } else if (prop.bathrooms >= req.bathrooms) {
        matchedReasons.push(`${prop.bathrooms} Bathrooms`)
      } else {
        bathroomsExact = false
        differences.push(`${prop.bathrooms} Bathrooms instead of ${req.bathrooms}+ requested`)
      }
    }

    // 6. Minimum Area (missing area MUST NOT confirm min_area_sqft)
    let areaExact = true
    if (req.min_area_sqft !== undefined && req.min_area_sqft > 0) {
      if (prop.area_sqft === null) {
        areaExact = false
        missingOrUnconfirmed.push('Area (sq.ft) not specified on listing')
        differences.push('Area size is not specified')
      } else if (prop.area_sqft >= req.min_area_sqft) {
        matchedReasons.push(`${prop.area_sqft.toLocaleString('en-IN')} sq.ft`)
      } else {
        areaExact = false
        differences.push(`Smaller area (${prop.area_sqft} sq.ft vs ${req.min_area_sqft} sq.ft requested)`)
      }
    }

    // 7. Furnishing
    let furnishingExact = true
    if (req.furnishing) {
      if (!prop.furnishing) {
        furnishingExact = false
        missingOrUnconfirmed.push('Furnishing status not provided')
      } else if (norm(prop.furnishing) === norm(req.furnishing)) {
        matchedReasons.push(prop.furnishing)
      } else {
        furnishingExact = false
        differences.push(`${prop.furnishing} instead of ${req.furnishing}`)
      }
    }

    // 8. Parking, Garden, Road Access, and Explicit Amenities
    let featuresExact = true
    let amenityScore = 100
    const requestedFeatures: Array<{ label: string; satisfied: boolean; missingField?: boolean }> = []

    if (req.parking_required) {
      const hasParking =
        Boolean(prop.parking && !/none|no parking/i.test(prop.parking)) ||
        amenitiesLower.some((a) => a.includes('parking')) ||
        /\bparking\b/.test(textCorpus)
      if (hasParking) {
        requestedFeatures.push({ label: 'Parking', satisfied: true })
        matchedReasons.push(prop.parking ? `Parking: ${prop.parking}` : 'Parking available')
      } else if (!prop.parking) {
        requestedFeatures.push({ label: 'Parking', satisfied: false, missingField: true })
        missingOrUnconfirmed.push('Parking availability not specified')
      } else {
        requestedFeatures.push({ label: 'Parking', satisfied: false })
        differences.push('Parking not available on this listing')
      }
    }

    if (req.garden_required) {
      const hasGarden =
        amenitiesLower.some((a) => a.includes('garden') || a.includes('lawn')) ||
        /\b(garden|lawn|landscaped|yard)\b/.test(textCorpus)
      requestedFeatures.push({ label: 'Garden', satisfied: hasGarden })
      if (hasGarden) matchedReasons.push('Garden / landscaped outdoor area')
      else differences.push('Private garden not listed')
    }

    if (req.road_access_preferred) {
      const hasRoad =
        amenitiesLower.some((a) => a.includes('road') || a.includes('highway')) ||
        /\b(main\s+road|road\s+access|highway|frontage|avenue|bypass|corner)\b/.test(textCorpus)
      requestedFeatures.push({ label: 'Road Access', satisfied: hasRoad })
      if (hasRoad) matchedReasons.push('Good main road / frontage access')
    }

    const extraAmenities = (req.amenities || []).filter(
      (a) => !['Parking', 'Garden', 'Road Access'].includes(a)
    )
    for (const am of extraAmenities) {
      const amLow = am.toLowerCase()
      const hit =
        amenitiesLower.some((pAm) => pAm.includes(amLow) || amLow.includes(pAm)) ||
        textCorpus.includes(amLow)
      requestedFeatures.push({ label: am, satisfied: hit })
      if (hit) matchedReasons.push(am)
      else differences.push(`Missing amenity: ${am}`)
    }

    if (requestedFeatures.length > 0) {
      const hits = requestedFeatures.filter((f) => f.satisfied).length
      amenityScore = Math.round((hits / requestedFeatures.length) * 100)
      if (hits < requestedFeatures.length) featuresExact = false
    }

    // Qualitative intent boost (affordable / luxury / peaceful)
    let intentBonus = 0
    if (req.keywords.includes('affordable') || req.keywords.includes('budget')) {
      const threshold = req.transaction_type === 'sale' ? 6500000 : 25000
      if (prop.price <= threshold) {
        intentBonus += 5
        matchedReasons.push('Budget-friendly pricing')
      }
    }
    if (req.keywords.includes('luxury') || req.keywords.includes('premium')) {
      const threshold = req.transaction_type === 'sale' ? 12000000 : 45000
      if (prop.price >= threshold || /luxury|villa|penthouse|duplex|premium/i.test(textCorpus)) {
        intentBonus += 6
        matchedReasons.push('Premium / luxury tier')
      }
    }
    if (req.intended_use && /peaceful|quiet|calm|residential|gated/i.test(textCorpus)) {
      intentBonus += 3
      matchedReasons.push('Quiet residential surroundings')
    }

    // Weighted Score (0-100) matching DEFAULT_MCDM_WEIGHTS (30 / 30 / 15 / 15 / 10)
    const rawWeighted =
      0.30 * locScore +
      0.30 * budgetScore +
      0.15 * typeScore +
      0.15 * bedroomsScore +
      0.10 * amenityScore +
      intentBonus

    const score = Math.min(100, Math.max(0, Math.round(rawWeighted)))

    // Classify strictly without ever mixing unrelated property categories/types
    if (req.needsCategoryClarification) {
      continue
    }

    const typeCompatible = req.property_type ? categoryMatch && typeExact : categoryMatch
    const isExact =
      purposeMatch &&
      typeCompatible &&
      locExact &&
      budgetExact &&
      bedroomsExact &&
      bathroomsExact &&
      areaExact &&
      furnishingExact &&
      featuresExact

    const isStrong =
      !isExact &&
      purposeMatch &&
      typeCompatible &&
      (req.city || req.state ? locScore >= 70 : true) &&
      (req.max_budget !== undefined ? budgetNear : true) &&
      score >= 62

    // Alternatives must ALWAYS preserve the requested category/type & transaction purpose
    // (only relaxing locality/city, budget slightly, or optional preferences)
    const isRelevantAlternative =
      !isExact &&
      !isStrong &&
      purposeMatch &&
      typeCompatible &&
      score >= 30

    if (!isExact && !isStrong && !isRelevantAlternative) {
      continue
    }

    const tier: MatchTier = isExact ? 'exact' : isStrong ? 'strong' : 'alternative'
    const explanation =
      tier === 'exact'
        ? `Exact match (${score}%): ${matchedReasons.slice(0, 4).join(', ') || 'Matches all specified requirements'}.`
        : tier === 'strong'
        ? `Strong match (${score}%): ${matchedReasons.slice(0, 3).join(', ')}.${differences.length ? ` Note: ${differences[0]}.` : ''}`
        : `Related alternative (${score}%): ${differences.slice(0, 2).join('; ') || 'Partially matches your criteria'}.`

    const item: RankedPropertyMatch = {
      property: prop,
      tier,
      score,
      matchedReasons: Array.from(new Set(matchedReasons)),
      partialReasons: Array.from(new Set(partialReasons)),
      missingOrUnconfirmed: Array.from(new Set(missingOrUnconfirmed)),
      differences: Array.from(new Set(differences)),
      explanation,
      criteriaScores: {
        location: locScore,
        budget: budgetScore,
        propertyType: typeScore,
        bedrooms: bedroomsScore,
        amenities: amenityScore,
      },
    }

    if (tier === 'exact') exactMatches.push(item)
    else if (tier === 'strong') strongMatches.push(item)
    else relatedAlternatives.push(item)
  }

  const sortMatches = (arr: RankedPropertyMatch[]) =>
    arr.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score
      if (req.keywords.includes('affordable') || req.keywords.includes('budget')) {
        return a.property.price - b.property.price
      }
      if (req.keywords.includes('luxury') || req.keywords.includes('premium')) {
        return b.property.price - a.property.price
      }
      return a.property.price - b.property.price
    })

  sortMatches(exactMatches)
  sortMatches(strongMatches)
  sortMatches(relatedAlternatives)

  const hasExactMatch = exactMatches.length > 0
  let noExactMatchMessage: string | null = null
  if (req.needsCategoryClarification) {
    noExactMatchMessage =
      'Please specify the property category you are looking for (for example: Independent House, Apartment, Villa, Residential Plot, Commercial Land, Commercial Shop, Office Space, Farmhouse, or Warehouse) so we only show matching properties.'
  } else if (!hasExactMatch) {
    const parts: string[] = []
    if (req.bedrooms) parts.push(`${req.bedrooms}-bedroom`)
    if (req.property_type) parts.push(req.property_type.toLowerCase())
    else if (req.category) parts.push(req.category)
    else parts.push('property')
    if (req.transaction_type) parts.push(`for ${req.transaction_type}`)
    if (req.city) parts.push(`in ${req.city}`)
    else if (req.state) parts.push(`in ${req.state}`)
    if (req.max_budget !== undefined) parts.push(`within ${formatInr(req.max_budget)}`)

    noExactMatchMessage =
      `Currently, no exact matching ${req.property_type ? req.property_type.toLowerCase() : req.category || 'property'} was found for ${parts.join(' ')}. ` +
      (strongMatches.length > 0 || relatedAlternatives.length > 0
        ? 'You can review matching options within this same category or choose to view related alternatives below.'
        : 'Try widening your city or budget range.')
  }

  return {
    extracted: req,
    hasExactMatch,
    noExactMatchMessage,
    exactMatches,
    strongMatches,
    relatedAlternatives: relatedAlternatives.slice(0, 12),
    totalEvaluated: properties.length,
  }
}
