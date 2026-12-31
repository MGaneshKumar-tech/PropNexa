import { createClient as createServiceClient } from '@supabase/supabase-js'
import { matchesRequestedCategoryAndType } from '../search/propertySearchService.ts'
import { extractRequirementsFromQuery } from '../search/nlRequirementExtractor.ts'

export interface SavedSearchCriteria {
  q?: string
  category?: string
  sub_category?: string
  listing_type?: string
  city?: string
  state?: string
  locality?: string
  min_price?: number
  max_price?: number
  bedrooms?: number
  amenities?: string[]
}

export interface AlertableProperty {
  id: string
  owner_id: string
  title: string
  category: string
  sub_category?: string | null
  listing_type: string
  price: number
  city: string
  state?: string | null
  locality?: string | null
  bedrooms?: number | null
  amenities?: string[] | null
  status: string
}

export function matchesSavedSearchCriteria(
  property: AlertableProperty,
  rawCriteria: SavedSearchCriteria | null | undefined
): boolean {
  if (!rawCriteria || property.status !== 'published') return false

  const nl = rawCriteria.q ? extractRequirementsFromQuery(rawCriteria.q) : null
  const reqCat =
    rawCriteria.category && rawCriteria.category !== 'all'
      ? rawCriteria.category.toLowerCase()
      : nl?.category
  const reqSub = rawCriteria.sub_category || nl?.property_type
  const reqTx =
    rawCriteria.listing_type && rawCriteria.listing_type !== 'all'
      ? rawCriteria.listing_type.toLowerCase()
      : nl?.transaction_type
  const reqCity = (rawCriteria.city || nl?.city || '').trim().toLowerCase()
  const reqState = (rawCriteria.state || nl?.state || '').trim().toLowerCase()
  const reqLocality = (rawCriteria.locality || nl?.locality || '').trim().toLowerCase()
  const minPrice = Number(rawCriteria.min_price ?? nl?.min_budget ?? 0)
  const maxPrice = Number(rawCriteria.max_price ?? nl?.max_budget ?? 0)
  const minBeds = Number(rawCriteria.bedrooms ?? nl?.bedrooms ?? 0)
  const reqAmenities = Array.isArray(rawCriteria.amenities) ? rawCriteria.amenities : []

  // Require at least one meaningful search constraint
  const hasAnyCriterion = Boolean(
    reqCat || reqSub || reqTx || reqCity || reqState || minPrice > 0 || maxPrice > 0 || minBeds > 0 || reqAmenities.length > 0
  )
  if (!hasAnyCriterion) return false

  if (reqTx && String(property.listing_type || '').toLowerCase() !== reqTx) {
    return false
  }

  if (reqCat || reqSub) {
    const check = matchesRequestedCategoryAndType(
      property.category,
      property.sub_category,
      reqCat,
      reqSub
    )
    if (!check.categoryMatch || (reqSub && !check.typeExact)) {
      return false
    }
  }

  if (reqCity) {
    const pc = String(property.city || '').toLowerCase()
    if (!pc.includes(reqCity) && !reqCity.includes(pc)) return false
  }

  if (reqState && !reqCity) {
    const ps = String(property.state || '').toLowerCase()
    if (!ps.includes(reqState) && !reqState.includes(ps)) return false
  }

  if (reqLocality) {
    const pl = String(property.locality || '').toLowerCase()
    if (!pl.includes(reqLocality) && !reqLocality.includes(pl)) return false
  }

  if (minPrice > 0 && Number(property.price) < minPrice) return false
  if (maxPrice > 0 && Number(property.price) > maxPrice) return false

  if (minBeds > 0) {
    if (property.bedrooms == null || Number(property.bedrooms) < minBeds) return false
  }

  if (reqAmenities.length > 0) {
    const propAm = (Array.isArray(property.amenities) ? property.amenities : []).map((a) =>
      String(a).toLowerCase()
    )
    const allPresent = reqAmenities.every((am) => {
      const target = String(am).toLowerCase()
      return propAm.some((pa) => pa.includes(target) || target.includes(pa))
    })
    if (!allPresent) return false
  }

  return true
}

function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
  if (!url || !key) return null
  return createServiceClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function dispatchSavedSearchAlertsForProperty(
  property: AlertableProperty,
  alertKind: 'new_match' | 'price_update' = 'new_match'
): Promise<{ matchedSearches: number; notificationsSent: number }> {
  if (property.status !== 'published') {
    return { matchedSearches: 0, notificationsSent: 0 }
  }

  const adminClient = getServiceRoleClient()
  if (!adminClient) {
    return { matchedSearches: 0, notificationsSent: 0 }
  }

  const { data: searches, error } = await adminClient
    .from('saved_searches')
    .select('id, customer_id, name, criteria, notify_on_match')
    .eq('notify_on_match', true)

  if (error || !searches || searches.length === 0) {
    return { matchedSearches: 0, notificationsSent: 0 }
  }

  const matchingSearches = searches.filter(
    (s: any) =>
      s.customer_id &&
      s.customer_id !== property.owner_id &&
      matchesSavedSearchCriteria(property, s.criteria as SavedSearchCriteria)
  )

  if (matchingSearches.length === 0) {
    return { matchedSearches: 0, notificationsSent: 0 }
  }

  const propLink = `/property/${property.id}`
  const priceText = `₹${Number(property.price).toLocaleString('en-IN')}${
    property.listing_type === 'rent' ? '/mo' : property.listing_type === 'lease' ? '/yr' : ''
  }`

  let sentCount = 0
  const notifiedCustomersThisRun = new Set<string>()

  for (const search of matchingSearches) {
    // Prevent multiple notifications to the same customer for the same property in one event
    if (notifiedCustomersThisRun.has(search.customer_id)) continue

    // Check saved_search_alerts dedup table first (if Migration 10 is applied)
    let dedupTableAvailable = true
    const { data: existingAlertRow, error: alertLookupErr } = await adminClient
      .from('saved_search_alerts')
      .select('id, price_snapshot')
      .eq('saved_search_id', search.id)
      .eq('property_id', property.id)
      .eq('alert_kind', alertKind)
      .maybeSingle()

    if (alertLookupErr && /saved_search_alerts|42P01|PGRST205/i.test(alertLookupErr.message || '')) {
      dedupTableAvailable = false
    } else if (existingAlertRow) {
      if (alertKind === 'new_match') continue
      if (
        alertKind === 'price_update' &&
        Number(existingAlertRow.price_snapshot) === Number(property.price)
      ) {
        continue
      }
    }

    // Fallback dedup against notifications table (protects even across multiple saved searches per customer)
    const { data: existingNotifs } = await adminClient
      .from('notifications')
      .select('id, message')
      .eq('user_id', search.customer_id)
      .eq('type', 'property_alert')
      .eq('link', propLink)
      .limit(5)

    const alreadyNotified = (existingNotifs || []).some((n: any) =>
      alertKind === 'new_match' ? true : String(n.message || '').includes(priceText)
    )
    if (alreadyNotified) continue

    const title =
      alertKind === 'price_update'
        ? `Price Updated on Saved Search Match`
        : `New Matching ${property.sub_category || property.category}: ${property.city}`

    const message =
      alertKind === 'price_update'
        ? `"${property.title}" matching your saved search "${search.name}" is now listed at ${priceText} in ${property.city}.`
        : `"${property.title}" (${property.listing_type.toUpperCase()} • ${priceText} in ${property.city}) matches your saved search "${search.name}".`

    const { data: insertedNotif, error: notifErr } = await adminClient
      .from('notifications')
      .insert({
        user_id: search.customer_id,
        title,
        message,
        link: propLink,
        type: 'property_alert',
        is_read: false,
      })
      .select('id')
      .single()

    if (!notifErr && insertedNotif) {
      sentCount++
      notifiedCustomersThisRun.add(search.customer_id)

      if (dedupTableAvailable) {
        await adminClient
          .from('saved_search_alerts')
          .upsert(
            {
              saved_search_id: search.id,
              customer_id: search.customer_id,
              property_id: property.id,
              alert_kind: alertKind,
              price_snapshot: Number(property.price),
              notification_id: insertedNotif.id,
            },
            { onConflict: 'saved_search_id,property_id,alert_kind' }
          )
      }
    }
  }

  return { matchedSearches: matchingSearches.length, notificationsSent: sentCount }
}
