/**
 * Returns a local category-appropriate SVG fallback image when a property photo
 * is unavailable or fails to load. Guarantees visual consistency between cards
 * and property detail pages without falling back to an unrelated category photo.
 */
export function getCategoryFallbackImage(
  category?: string | null,
  subCategory?: string | null
): string {
  const c = (category || '').trim().toLowerCase()
  const s = (subCategory || '').trim().toLowerCase()

  if (s.includes('warehouse') || s.includes('godown') || s.includes('storage')) {
    return '/images/fallback-warehouse.svg'
  }
  if (c === 'land' || s.includes('land') || s.includes('plot')) {
    return '/images/fallback-land.svg'
  }
  if (s.includes('villa') || s.includes('bungalow') || s.includes('farm')) {
    return '/images/fallback-villa.svg'
  }
  if (s.includes('apartment') || s.includes('flat') || s.includes('studio') || s.includes('penthouse')) {
    return '/images/fallback-apartment.svg'
  }
  if (
    c === 'commercial' ||
    s.includes('shop') ||
    s.includes('office') ||
    s.includes('showroom') ||
    s.includes('retail')
  ) {
    return '/images/fallback-commercial.svg'
  }
  if (c === 'residential' || s.includes('house') || s.includes('home') || s.includes('guest')) {
    return '/images/fallback-house.svg'
  }

  return '/images/property-fallback.svg'
}
