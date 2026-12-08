export interface ExtractedPropertyRequirement {
  rawQuery: string
  transaction_type?: 'sale' | 'rent' | 'lease'
  category?: 'residential' | 'commercial' | 'land' | 'other'
  property_type?: string
  city?: string
  state?: string
  locality?: string
  min_budget?: number
  max_budget?: number
  bedrooms?: number
  bathrooms?: number
  min_area_sqft?: number
  furnishing?: 'unfurnished' | 'semi-furnished' | 'fully-furnished'
  parking_required?: boolean
  garden_required?: boolean
  road_access_preferred?: boolean
  intended_use?: string
  amenities: string[]
  keywords: string[]
  missingHints: string[]
  needsCategoryClarification?: boolean
  includeAlternativesRequested?: boolean
  isFollowUp?: boolean
}

const KNOWN_CITIES: Array<{ canonical: string; aliases: string[]; localities: string[] }> = [
  {
    canonical: 'Chennai',
    aliases: ['chennai', 'madras', 'chenai'],
    localities: ['adyar', 'anna nagar', 'velachery', 'omr', 'thoraipakkam', 'guindy', 't nagar', 'mylapore', 'besant nagar', 'porur', 'tambaram', 'ecr', 'nungambakkam', 'sholinganallur'],
  },
  {
    canonical: 'Madurai',
    aliases: ['madurai', 'madhurai'],
    localities: ['kk nagar', 'anna nagar madurai', 'simmakkal', 'mattuthavani', 'goripalayam', 'tallakulam', 'thirupparankundram', 'ss colony', 'arapalayam', 'bypass road'],
  },
  {
    canonical: 'Coimbatore',
    aliases: ['coimbatore', 'kovai', 'cbe', 'coimbator'],
    localities: ['rs puram', 'race course', 'peelamedu', 'saibaba colony', 'gandhipuram', 'saravanampatti', 'avinashi road', 'tidel park', 'vadavalli', 'singanallur'],
  },
  {
    canonical: 'Ooty',
    aliases: ['ooty', 'udhagamandalam', 'ootacamund', 'nilgiris'],
    localities: ['coonoor road', 'lovedale', 'elk hill', 'charring cross', 'doddabetta', 'fern hill', 'kandal', 'botanical garden'],
  },
  {
    canonical: 'Sivakasi',
    aliases: ['sivakasi'],
    localities: ['thiruthangal', 'reserve line', 'naranapuram', 'bypass road', 'sattur road', 'new bus stand'],
  },
  {
    canonical: 'Virudhunagar',
    aliases: ['virudhunagar'],
    localities: ['sivakasi road', 'collectorate', 'rosalpatti', 'pavadi thoppu', 'sulakkarai'],
  },
  {
    canonical: 'Trichy',
    aliases: ['trichy', 'tiruchirappalli', 'tiruchirapalli'],
    localities: ['thillai nagar', 'srirangam', 'kk nagar trichy', 'cantonment', 'woraiyur', 'tennur', 'ponmalai'],
  },
  {
    canonical: 'Salem',
    aliases: ['salem'],
    localities: ['fairlands', 'alagapuram', 'hasthampatti', 'shevapet', 'five roads', 'ammapet', 'suramangalam'],
  },
  {
    canonical: 'Bengaluru',
    aliases: ['bengaluru', 'bangalore', 'bengluru', 'banglore', 'blr'],
    localities: ['indiranagar', 'whitefield', 'koramangala', 'hsr layout', 'jayanagar', 'electronic city', 'hebbal', 'marathahalli', 'mg road', 'yelahanka'],
  },
  {
    canonical: 'Kochi',
    aliases: ['kochi', 'cochin', 'ernakulam'],
    localities: ['kakkanad', 'edappally', 'panampilly nagar', 'marine drive', 'fort kochi', 'kaloor', 'vyttila', 'aluva'],
  },
  {
    canonical: 'Thiruvananthapuram',
    aliases: ['thiruvananthapuram', 'trivandrum', 'tvm'],
    localities: ['east fort', 'kowdiar', 'pattom', 'kazhakkoottam', 'technopark', 'vazhuthacaud', 'ulloor'],
  },
  {
    canonical: 'Hyderabad',
    aliases: ['hyderabad', 'hyd'],
    localities: ['gachibowli', 'madhapur', 'banjara hills', 'jubilee hills', 'hitech city', 'kondapur', 'secunderabad'],
  },
]

const KNOWN_STATES: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Tamil Nadu', aliases: ['tamil nadu', 'tamilnadu', 'tn'] },
  { canonical: 'Kerala', aliases: ['kerala'] },
  { canonical: 'Karnataka', aliases: ['karnataka'] },
  { canonical: 'Telangana', aliases: ['telangana'] },
  { canonical: 'Andhra Pradesh', aliases: ['andhra pradesh'] },
  { canonical: 'Maharashtra', aliases: ['maharashtra'] },
  { canonical: 'Puducherry', aliases: ['puducherry', 'pondicherry'] },
  { canonical: 'Goa', aliases: ['goa'] },
]

const WORD_NUMBERS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  single: 1,
}

function parseIndianNumberToken(numStr: string, unit?: string): number | undefined {
  const num = parseFloat(numStr.replace(/,/g, ''))
  if (Number.isNaN(num) || num <= 0) return undefined
  const u = (unit || '').toLowerCase()
  if (u === 'cr' || u === 'crore' || u === 'crores') return Math.round(num * 10000000)
  if (u === 'l' || u === 'lac' || u === 'lacs' || u === 'lakh' || u === 'lakhs') return Math.round(num * 100000)
  if (u === 'k' || u === 'thousand') return Math.round(num * 1000)
  return Math.round(num)
}

function escapeRegExp(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function extractRequirementsFromQuery(rawQuery: string): ExtractedPropertyRequirement {
  const trimmed = (rawQuery || '').trim()
  const lower = trimmed.toLowerCase()
  const result: ExtractedPropertyRequirement = {
    rawQuery: trimmed,
    amenities: [],
    keywords: [],
    missingHints: [],
  }

  if (!trimmed) {
    result.missingHints.push('Please describe the property type, location, or budget you are looking for.')
    return result
  }

  // 1. Extract explicit transaction type
  if (/\b(for\s+sale|to\s+buy|buy|purchase|sale|selling|own)\b/.test(lower)) {
    result.transaction_type = 'sale'
  } else if (/\b(long[\s-]+lease|for\s+lease|on\s+lease|lease|annual\s+lease)\b/.test(lower)) {
    result.transaction_type = 'lease'
  } else if (/\b(for\s+rent|to\s+rent|rent|rental|monthly|per\s+month|\/month|tenant|pg|paying\s+guest)\b/.test(lower)) {
    result.transaction_type = 'rent'
  }

  // 2. Extract property category & specific property_type with synonym and spelling variation awareness
  if (/\b(com+ercial\s+land|com+ercial\s+plot|industrial\s+land|industrial\s+plot|highway\s+commercial\s+plot|highway\s+land|business\s+plot)\b/.test(lower)) {
    result.category = 'land'
    result.property_type = 'Commercial Land'
  } else if (/\b(residential\s+land|residential\s+plot|housing\s+plot|house\s+plot|villa\s+plot|dtcp\s+plot|cmda\s+plot)\b/.test(lower)) {
    result.category = 'land'
    result.property_type = lower.includes('commercial') ? 'Commercial Land' : 'Residential Land'
  } else if (/\b(agricultural\s+land|farm\s+land|farmland)\b/.test(lower)) {
    result.category = 'land'
    result.property_type = 'Agricultural Land'
  } else if (/\b(land|lands|plot|plots|site|sites|acre|acres)\b/.test(lower)) {
    result.category = 'land'
    if (lower.includes('commercial')) result.property_type = 'Commercial Land'
    else if (lower.includes('residential')) result.property_type = 'Residential Land'
  } else if (/\bshow\s*room\b/.test(lower)) {
    result.category = 'commercial'
    result.property_type = 'Showroom'
  } else if (/\b(shop|shops|com+ercial\s+shop|retail|store|boutique|cafe\s+space|kiosk|mart|supermarket)\b/.test(lower)) {
    result.category = 'commercial'
    result.property_type = 'Shop'
  } else if (/\b(office|offices|workspace|work\s+space|co-?working|coworking|it\s+space|it\s+park|corporate\s+suite)\b/.test(lower)) {
    result.category = 'commercial'
    result.property_type = 'Office'
  } else if (/\b(ware\s*house|ware\s*houses|godown|logistics\s+hub|industrial\s+shed|storage\s+unit|cold\s+storage)\b/.test(lower)) {
    result.category = 'other'
    result.property_type = 'Warehouse'
  } else if (/\b(farm\s*house|studio|pg|hostel|guest\s+house|guesthouse|service\s+apartment|penthouse|co-?living)\b/.test(lower)) {
    if (/\b(penthouse|studio|service\s+apartment)\b/.test(lower)) {
      result.category = lower.includes('service') ? 'other' : 'residential'
      result.property_type = lower.includes('penthouse')
        ? 'Penthouse'
        : lower.includes('service')
        ? 'Service Apartment'
        : 'Studio'
    } else {
      result.category = 'other'
      result.property_type = lower.includes('farm')
        ? 'Farmhouse'
        : lower.includes('guest')
        ? 'Guest House'
        : 'PG Accommodation'
    }
  } else if (/\b(villa|villas|bungalow|bungalows|duplex\s+villa|cottage)\b/.test(lower)) {
    result.category = 'residential'
    result.property_type = 'Villa'
  } else if (/\b(independant\s+house|independent\s+house|individual\s+house|standalone\s+house|row\s+house|house|houses|home|homes)\b/.test(lower)) {
    result.category = 'residential'
    result.property_type = 'Independent House'
  } else if (/\b(app?artments?|aprtments?|flat|flats|condo|condominium)\b/.test(lower)) {
    result.category = 'residential'
    result.property_type = 'Apartment'
  } else if (/\bcom+ercial\b/.test(lower)) {
    result.category = 'commercial'
  } else if (/\bresidential\b/.test(lower)) {
    result.category = 'residential'
  }

  // 3. Extract bedrooms & bathrooms
  const numBedMatch = lower.match(/\b(\d+)\s*(?:-\s*)?(?:bhk|bedroom|bedrooms|bed|beds|br)\b/)
  if (numBedMatch?.[1]) {
    result.bedrooms = parseInt(numBedMatch[1], 10)
    if (!result.category) result.category = 'residential'
  } else {
    for (const [word, val] of Object.entries(WORD_NUMBERS)) {
      if (new RegExp(`\\b${word}\\s*(?:-\\s*)?(?:bhk|bedroom|bedrooms|bed)\\b`).test(lower)) {
        result.bedrooms = val
        if (!result.category) result.category = 'residential'
        break
      }
    }
  }

  const bathMatch = lower.match(/\b(\d+)\s*(?:-\s*)?(?:bath|bathroom|bathrooms)\b/)
  if (bathMatch?.[1]) {
    result.bathrooms = parseInt(bathMatch[1], 10)
  }

  // 4. Extract minimum area in sq.ft
  const areaMatch = lower.match(/\b(\d{3,6})\s*(?:\+\s*)?(?:sq\.?\s*ft|sqft|sft|square\s*feet)\b/)
  if (areaMatch?.[1]) {
    result.min_area_sqft = parseInt(areaMatch[1], 10)
  }

  // 5. Extract budgets cleanly (ranges + max + min)
  const rangeMatch = lower.match(
    /(?:between|from)\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k|thousand)?\s*(?:and|to|-)\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k|thousand)?/i
  )
  if (rangeMatch) {
    const low = parseIndianNumberToken(rangeMatch[1], rangeMatch[2] || rangeMatch[4])
    const high = parseIndianNumberToken(rangeMatch[3], rangeMatch[4])
    if (low && high) {
      result.min_budget = Math.min(low, high)
      result.max_budget = Math.max(low, high)
    }
  } else {
    const maxBudgetMatch = lower.match(
      /(?:below|under|within|upto|up\s*to|max|maximum|less\s*than|<=?)\s*(?:rs\.?|inr|₹)?\s*([0-9][0-9,]*(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k|thousand)?\b/i
    )
    if (maxBudgetMatch) {
      const parsed = parseIndianNumberToken(maxBudgetMatch[1], maxBudgetMatch[2])
      if (parsed) result.max_budget = parsed
    } else {
      // Fallback: standalone currency / unit like "₹20,000", "1 crore", "45 lakhs", "25k"
      const unitBudgetMatch =
        lower.match(/(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k|thousand)?/i) ||
        lower.match(/\b([0-9][0-9,]*(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs|k|thousand)\b/i)
      if (unitBudgetMatch) {
        const parsed = parseIndianNumberToken(unitBudgetMatch[1], unitBudgetMatch[2])
        if (parsed) result.max_budget = parsed
      }
    }
  }

  // Keep transaction_type undefined when omitted so "Land" or category-only searches
  // filter strictly by category rather than inventing sale vs rent vs lease.

  // 6. Extract state, city & locality dynamically
  for (const stateEntry of KNOWN_STATES) {
    if (stateEntry.aliases.some((alias) => new RegExp(`\\b${escapeRegExp(alias)}\\b`, 'i').test(lower))) {
      result.state = stateEntry.canonical
      break
    }
  }

  for (const cityEntry of KNOWN_CITIES) {
    for (const alias of cityEntry.aliases) {
      if (new RegExp(`\\b${escapeRegExp(alias)}\\b`, 'i').test(lower)) {
        result.city = cityEntry.canonical
        break
      }
    }
    for (const loc of cityEntry.localities) {
      if (new RegExp(`\\b${escapeRegExp(loc)}\\b`, 'i').test(lower)) {
        result.locality = loc
          .split(' ')
          .map((w) => (w.length <= 3 && w === w.toUpperCase() ? w : w[0].toUpperCase() + w.slice(1)))
          .join(' ')
        if (!result.city) result.city = cityEntry.canonical
        break
      }
    }
    if (result.city && result.locality) break
  }

  if (!result.city && !result.state) {
    const genericCityMatch = trimmed.match(
      /\b(?:in|at|near|around)\s+([A-Za-z][A-Za-z\s]{2,24}?)(?=\s+(?:below|under|within|upto|with|for|above|from|around|budget|max|rs|₹|$)|[,.!?])/i
    )
    if (genericCityMatch?.[1]) {
      const candidate = genericCityMatch[1].trim()
      if (!/^(a|an|the|good|peaceful|quiet|residential|commercial|prime)$/i.test(candidate)) {
        result.city = candidate.replace(/\b\w/g, (c) => c.toUpperCase())
      }
    }
  }

  // 7. Furnishing, parking, garden, road access, amenities & intended use
  if (/\bfully[\s-]+furnished\b/.test(lower)) result.furnishing = 'fully-furnished'
  else if (/\bsemi[\s-]+furnished\b/.test(lower)) result.furnishing = 'semi-furnished'
  else if (/\bunfurnished\b/.test(lower)) result.furnishing = 'unfurnished'

  const amenitiesSet = new Set<string>()
  if (/\b(parking|car\s+park|covered\s+parking|garage)\b/.test(lower)) {
    result.parking_required = true
    amenitiesSet.add('Parking')
  }
  if (/\b(garden|lawn|backyard|yard|landscaped)\b/.test(lower)) {
    result.garden_required = true
    amenitiesSet.add('Garden')
  }
  if (/\b(road\s+access|main\s+road|highway|road\s+frontage|corner\s+road)\b/.test(lower)) {
    result.road_access_preferred = true
    amenitiesSet.add('Road Access')
  }
  if (/\b(power\s+backup|backup|generator|inverter)\b/.test(lower)) amenitiesSet.add('Power Backup')
  if (/\b(lift|elevator)\b/.test(lower)) amenitiesSet.add('Elevator / Lift')
  if (/\b(security|guard)\b/.test(lower)) amenitiesSet.add('Security Guard')
  if (/\bcctv\b/.test(lower)) amenitiesSet.add('CCTV Surveillance')
  if (/\b(gym|fitness)\b/.test(lower)) amenitiesSet.add('Gym / Fitness Room')
  if (/\b(pool|swimming)\b/.test(lower)) amenitiesSet.add('Swimming Pool')
  if (/\b(water|borewell)\b/.test(lower)) amenitiesSet.add('24/7 Water Supply')
  if (/\bgated\b/.test(lower)) amenitiesSet.add('Gated Community')
  if (/\b(ac|air\s+conditioning)\b/.test(lower)) amenitiesSet.add('Air Conditioning')
  result.amenities = Array.from(amenitiesSet)

  // Intended use & qualitative preference keywords
  if (/\b(peaceful|quiet|calm|family|residential\s+location)\b/.test(lower)) {
    result.intended_use = 'Family residence'
  } else if (/\b(retail|shop|customer|footfall|showroom|business)\b/.test(lower)) {
    result.intended_use = 'Retail / commercial business'
  } else if (/\b(office|team|startup|corporate|it|company)\b/.test(lower)) {
    result.intended_use = 'Corporate office workspace'
  } else if (/\b(investment|build|construction|future)\b/.test(lower)) {
    result.intended_use = 'Long-term investment / development'
  }

  for (const kw of ['luxury', 'premium', 'affordable', 'budget', 'peaceful', 'quiet', 'garden', 'parking', 'road access', 'family', 'highway', 'corner', 'spacious', 'modern']) {
    if (lower.includes(kw)) result.keywords.push(kw)
  }

  // Track genuinely missing critical details without inventing them
  if (!result.city && !result.state) result.missingHints.push('city or preferred location')
  if (!result.transaction_type) result.missingHints.push('transaction purpose (buy/sale, rent, or lease)')
  if (result.max_budget === undefined) result.missingHints.push('maximum budget')

  result.needsCategoryClarification =
    !result.category &&
    !result.property_type &&
    !result.bedrooms &&
    !result.bathrooms &&
    !result.transaction_type
  result.includeAlternativesRequested =
    /\b(alternatives?|similar|other\s+options|broaden|expand|yes|sure|ok|please\s+show)\b/.test(lower)

  return result
}

export function getCategoryForSubCategory(
  subCategory: string
): '' | 'residential' | 'commercial' | 'land' | 'other' {
  const s = (subCategory || '').trim().toLowerCase()
  if (!s) return ''
  if (['residential plot', 'residential land', 'commercial land', 'commercial plot', 'plot'].includes(s)) {
    return 'land'
  }
  if (['commercial shop', 'shop', 'office space', 'office', 'showroom'].includes(s)) {
    return 'commercial'
  }
  if (['warehouse', 'farmhouse', 'guest house'].includes(s)) {
    return 'other'
  }
  if (['independent house', 'house', 'apartment', 'flat', 'villa', 'studio', 'penthouse'].includes(s)) {
    return 'residential'
  }
  return ''
}

export function isFollowUpRefinement(rawQuery: string): boolean {
  const lower = (rawQuery || '').trim().toLowerCase()
  if (!lower) return false
  return (
    /^(only|also|what\s+about|how\s+about|instead|make\s+it|with|without|filter|narrow|show\s+only|show\s+cheaper|cheaper|any\s+under|increase|reduce|within|under|below)\b/.test(
      lower
    ) ||
    /\b(same\s+city|those|these|above|previous|that\s+search|from\s+earlier|with\s+parking|with\s+garden|cheaper\s+ones|lower\s+budget)\b/.test(
      lower
    )
  )
}

export function mergeRequirements(
  previous: ExtractedPropertyRequirement | null | undefined,
  followUpQuery: string
): ExtractedPropertyRequirement {
  const next = extractRequirementsFromQuery(followUpQuery)
  if (!previous) return next

  const looksLikeFollowUp =
    isFollowUpRefinement(followUpQuery) ||
    /\b(alternatives?|similar|yes|sure|ok|broaden|other\s+cities)\b/i.test(followUpQuery) ||
    (!next.property_type && !next.category && !next.city)

  if (!looksLikeFollowUp) return next

  const mergedAmenities = Array.from(new Set([...(previous.amenities || []), ...next.amenities]))
  const mergedKeywords = Array.from(new Set([...(previous.keywords || []), ...next.keywords]))

  const nextCategory = next.category ?? previous.category
  const categoryChanged = Boolean(next.category && next.category !== previous.category)
  const isNonBedroomCategory = nextCategory === 'land' || nextCategory === 'commercial'

  const merged: ExtractedPropertyRequirement = {
    rawQuery: `${previous.rawQuery} -> ${followUpQuery}`,
    transaction_type: next.transaction_type ?? previous.transaction_type,
    category: nextCategory,
    property_type:
      next.property_type ?? (categoryChanged ? undefined : previous.property_type),
    city: next.city ?? previous.city,
    state: next.city && next.city !== previous.city ? next.state : next.state ?? previous.state,
    locality: next.city && next.city !== previous.city ? next.locality : next.locality ?? previous.locality,
    min_budget: next.min_budget ?? previous.min_budget,
    max_budget: next.max_budget ?? previous.max_budget,
    bedrooms: isNonBedroomCategory ? undefined : next.bedrooms ?? (categoryChanged ? undefined : previous.bedrooms),
    bathrooms: isNonBedroomCategory ? undefined : next.bathrooms ?? (categoryChanged ? undefined : previous.bathrooms),
    min_area_sqft: next.min_area_sqft ?? previous.min_area_sqft,
    furnishing: isNonBedroomCategory ? undefined : next.furnishing ?? (categoryChanged ? undefined : previous.furnishing),
    parking_required: next.parking_required || previous.parking_required,
    garden_required: next.garden_required || previous.garden_required,
    road_access_preferred: next.road_access_preferred || previous.road_access_preferred,
    intended_use: next.intended_use ?? previous.intended_use,
    amenities: mergedAmenities,
    keywords: mergedKeywords,
    missingHints: [],
    needsCategoryClarification: false,
    includeAlternativesRequested: next.includeAlternativesRequested,
    isFollowUp: true,
  }

  if (!merged.city && !merged.state) merged.missingHints.push('city or preferred location')
  if (!merged.transaction_type) merged.missingHints.push('transaction purpose (buy/sale, rent, or lease)')
  if (merged.max_budget === undefined) merged.missingHints.push('maximum budget')
  merged.needsCategoryClarification =
    !merged.category &&
    !merged.property_type &&
    !merged.bedrooms &&
    !merged.bathrooms &&
    !merged.transaction_type

  return merged
}
