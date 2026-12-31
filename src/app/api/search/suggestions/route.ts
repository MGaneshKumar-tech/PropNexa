import { NextRequest, NextResponse } from 'next/server'
import { fetchAllEligiblePublishedProperties } from '@/lib/search/propertySearchService.ts'
import { extractRequirementsFromQuery } from '@/lib/search/nlRequirementExtractor.ts'
import { buildSafeApiErrorPayload } from '@/lib/utils/supabaseError.ts'

export interface SearchSuggestionItem {
  id: string
  label: string
  kind: 'category_deal' | 'category_city' | 'location' | 'listing'
  count: number
  params: {
    q?: string
    category?: string
    sub_category?: string
    listing_type?: string
    city?: string
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const rawQ = (searchParams.get('q') || '').trim()

    const allPublished = await fetchAllEligiblePublishedProperties(500)
    if (!rawQ) {
      // Return quick top supported category/city entry suggestions without AI overhead
      const quickCounts = new Map<string, { label: string; category: string; sub_category?: string; count: number }>()
      for (const p of allPublished) {
        const sub = p.sub_category || p.category
        const k = `${p.category}|${sub}`
        const cur = quickCounts.get(k) || { label: sub, category: p.category, sub_category: p.sub_category, count: 0 }
        cur.count++
        quickCounts.set(k, cur)
      }

      const suggestions: SearchSuggestionItem[] = Array.from(quickCounts.entries())
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 6)
        .map(([k, v]) => ({
          id: `popular-${k}`,
          label: `${v.label} (${v.count})`,
          kind: 'category_deal',
          count: v.count,
          params: {
            category: v.category,
            sub_category: v.sub_category,
          },
        }))

      return NextResponse.json({ success: true, suggestions })
    }

    const qLow = rawQ.toLowerCase()
    const parsed = extractRequirementsFromQuery(rawQ)
    const suggestions: SearchSuggestionItem[] = []
    const seenIds = new Set<string>()

    const addSuggestion = (item: SearchSuggestionItem) => {
      if (item.count <= 0 || seenIds.has(item.id)) return
      seenIds.add(item.id)
      suggestions.push(item)
    }

    // 1. Category / Sub-Category + Transaction combinations backed by real published counts
    const matchedCategoryProps = allPublished.filter((p) => {
      if (parsed.property_type) {
        const ptLow = parsed.property_type.toLowerCase()
        const ps = (p.sub_category || '').toLowerCase()
        if (ptLow === 'residential land') return p.category === 'land' && /residential|plot/.test(ps) && !/commercial/.test(ps)
        if (ptLow === 'commercial land') return p.category === 'land' && /commercial/.test(ps)
        if (ptLow === 'shop') return ps.includes('shop')
        if (ptLow === 'office') return ps.includes('office')
        if (ptLow === 'independent house') return ps.includes('house')
        if (ptLow === 'apartment') return ps.includes('apartment') || ps.includes('flat')
        return ps.includes(ptLow)
      }
      if (parsed.category) return p.category === parsed.category
      return (p.sub_category || p.category).toLowerCase().includes(qLow)
    })

    if (matchedCategoryProps.length > 0 && (parsed.category || parsed.property_type)) {
      const displayCategory =
        parsed.property_type ||
        (parsed.category === 'land'
          ? 'Land & Plots'
          : parsed.category === 'commercial'
          ? 'Commercial Properties'
          : 'Residential Properties')

      for (const tx of ['sale', 'rent', 'lease'] as const) {
        const txProps = matchedCategoryProps.filter((p) => p.listing_type === tx)
        if (txProps.length > 0) {
          addSuggestion({
            id: `cat-tx-${displayCategory}-${tx}`,
            label: `${displayCategory} for ${tx[0].toUpperCase() + tx.slice(1)}`,
            kind: 'category_deal',
            count: txProps.length,
            params: {
              category: parsed.category,
              sub_category: parsed.property_type && parsed.property_type !== 'Shop' && parsed.property_type !== 'Office'
                ? parsed.property_type
                : parsed.property_type === 'Shop'
                ? 'Commercial Shop'
                : parsed.property_type === 'Office'
                ? 'Office Space'
                : undefined,
              listing_type: tx,
              city: parsed.city,
            },
          })
        }
      }

      // Top real cities for this category
      const cityCountMap = new Map<string, number>()
      for (const p of matchedCategoryProps) {
        cityCountMap.set(p.city, (cityCountMap.get(p.city) || 0) + 1)
      }
      for (const [city, cnt] of Array.from(cityCountMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 4)) {
        addSuggestion({
          id: `cat-city-${displayCategory}-${city}`,
          label: `${displayCategory} in ${city}`,
          kind: 'category_city',
          count: cnt,
          params: {
            category: parsed.category,
            sub_category:
              parsed.property_type === 'Shop'
                ? 'Commercial Shop'
                : parsed.property_type === 'Office'
                ? 'Office Space'
                : parsed.property_type,
            city,
            listing_type: parsed.transaction_type,
          },
        })
      }
    }

    // 2. Real City & Locality suggestions from DB
    const locMap = new Map<string, { label: string; city: string; count: number }>()
    for (const p of allPublished) {
      if (p.city.toLowerCase().includes(qLow) || (parsed.city && p.city.toLowerCase() === parsed.city.toLowerCase())) {
        const key = `city|${p.city}`
        const cur = locMap.get(key) || { label: `${p.city} (All Properties)`, city: p.city, count: 0 }
        cur.count++
        locMap.set(key, cur)
      }
      if (p.locality && p.locality.toLowerCase().includes(qLow)) {
        const key = `loc|${p.locality}|${p.city}`
        const cur = locMap.get(key) || { label: `${p.locality}, ${p.city}`, city: p.city, count: 0 }
        cur.count++
        locMap.set(key, cur)
      }
    }
    for (const [k, v] of Array.from(locMap.entries()).sort((a, b) => b[1].count - a[1].count).slice(0, 4)) {
      addSuggestion({
        id: `loc-${k}`,
        label: v.label,
        kind: 'location',
        count: v.count,
        params: {
          city: v.city,
          q: k.startsWith('loc|') ? v.label.split(',')[0] : undefined,
        },
      })
    }

    // 3. Real listing title matches if user typed specific name
    for (const p of allPublished) {
      if (p.title.toLowerCase().includes(qLow)) {
        addSuggestion({
          id: `listing-${p.id}`,
          label: `${p.title} • ${p.city}`,
          kind: 'listing',
          count: 1,
          params: { q: p.title, category: p.category, sub_category: p.sub_category, city: p.city },
        })
      }
      if (suggestions.length >= 8) break
    }

    return NextResponse.json({ success: true, suggestions: suggestions.slice(0, 8) })
  } catch (err: unknown) {
    const safeErr = buildSafeApiErrorPayload(err, 'Failed to load search suggestions')
    return NextResponse.json(safeErr.body, { status: safeErr.status })
  }
}
