'use client'

import React from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { X, Building2, ShieldCheck, MapPin, Scale, Trash2, CheckCircle2 } from 'lucide-react'
import { buttonVariants, Button } from './Button'
import { Badge } from './Badge'
import { SharePropertyControl } from './SharePropertyControl'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'
import { computeExplainableWsmMatch, type MatchSearchPreferences } from '@/lib/algorithms/explainableMatch'

export interface PropertyCompareItem {
  id: string
  title: string
  category: string
  sub_category?: string
  listing_type: string
  price: number
  area_sqft?: number | null
  bedrooms?: number | null
  bathrooms?: number | null
  furnishing?: string | null
  parking?: string | null
  city: string
  locality?: string
  state?: string
  amenities?: string[]
  verification_stage?: string
  status?: string
  image_url?: string
  matching_score?: number
  is_demo?: boolean
}

interface ComparisonTableProps {
  properties: PropertyCompareItem[]
  onRemove?: (id: string) => void
  onClearAll?: () => void
  preferences?: MatchSearchPreferences | null
}

function formatPrice(price: number, type: string): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(price)
  if (type === 'rent') return `${formatted} / mo`
  if (type === 'lease') return `${formatted} / yr`
  return formatted
}

function rowDiffers<T>(items: PropertyCompareItem[], getter: (p: PropertyCompareItem) => T): boolean {
  if (items.length < 2) return false
  const first = JSON.stringify(getter(items[0]))
  return items.some((p) => JSON.stringify(getter(p)) !== first)
}

export function PropertyComparisonTable({
  properties,
  onRemove,
  onClearAll,
  preferences,
}: ComparisonTableProps) {
  if (properties.length === 0) {
    return (
      <div className="text-center py-12 space-y-4">
        <Building2 className="w-12 h-12 text-gray-300 mx-auto" />
        <p className="text-sm text-gray-600 font-semibold">No properties selected for comparison yet.</p>
        <p className="text-xs text-gray-400">
          Select 2 to 4 properties via &ldquo;+ Compare&rdquo; on any property card or detail page.
        </p>
        <Link
          href="/explore"
          className={buttonVariants({ variant: 'primary', size: 'sm', className: 'font-bold' })}
        >
          Browse Properties
        </Link>
      </div>
    )
  }

  const allSameCategory = properties.length > 1 && properties.every((p) => p.category === properties[0].category)
  const allSameType = properties.length > 1 && properties.every((p) => p.listing_type === properties[0].listing_type)
  const allSameCity = properties.length > 1 && properties.every((p) => p.city === properties[0].city)
  const lowestPrice = Math.min(...properties.map((p) => Number(p.price) || 0))
  const largestArea = Math.max(...properties.map((p) => Number(p.area_sqft) || 0))

  const priceDiffers = rowDiffers(properties, (p) => p.price)
  const locDiffers = rowDiffers(properties, (p) => `${p.city}|${p.locality || ''}`)
  const areaDiffers = rowDiffers(properties, (p) => p.area_sqft || 0)
  const bedDiffers = rowDiffers(properties, (p) => `${p.bedrooms || 0}|${p.bathrooms || 0}`)
  const catDiffers = rowDiffers(properties, (p) => `${p.category}|${p.sub_category || ''}|${p.listing_type}`)
  const amenDiffers = rowDiffers(properties, (p) => (p.amenities || []).slice().sort())

  const matchResults = properties.map((p) =>
    computeExplainableWsmMatch(
      {
        id: p.id,
        title: p.title,
        category: p.category,
        sub_category: p.sub_category,
        listing_type: p.listing_type as 'sale' | 'rent' | 'lease',
        price: Number(p.price),
        area_sqft: p.area_sqft ?? null,
        bedrooms: p.bedrooms ?? null,
        bathrooms: p.bathrooms ?? null,
        city: p.city,
        locality: p.locality,
        state: p.state,
        amenities: p.amenities || [],
        status: p.status || 'published',
      },
      preferences
    )
  )
  const showWsmRow = matchResults.some((m) => m.hasMeaningfulPreferences)

  return (
    <div className="space-y-4">
      <div className="p-3 bg-slate-50 border border-gray-200 rounded-xl text-xs flex flex-wrap gap-2.5 items-center justify-between text-gray-600">
        <div className="flex flex-wrap gap-2 items-center">
          <span className="font-bold text-[#0F2D4A]">Comparison Insights:</span>
          {properties.length === 1 ? (
            <span className="text-amber-700 font-semibold">
              Select at least 1 more property (2–4 supported) for side-by-side difference highlighting.
            </span>
          ) : (
            <>
              {allSameCity ? <Badge variant="mint">Same City ({properties[0].city})</Badge> : <Badge variant="warning">Different Cities</Badge>}
              {allSameCategory ? <Badge variant="neutral">Same Category ({properties[0].category})</Badge> : <Badge variant="warning">Mixed Categories</Badge>}
              {allSameType ? <Badge variant="neutral">Same Deal ({properties[0].listing_type.toUpperCase()})</Badge> : <Badge variant="warning">Mixed Deal Types</Badge>}
            </>
          )}
        </div>
        {onClearAll && (
          <Button type="button" variant="outline" size="sm" onClick={onClearAll} className="text-xs font-bold gap-1">
            <Trash2 className="w-3.5 h-3.5 text-rose-500" /> Clear All
          </Button>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-gray-200">
        <table className="w-full text-left border-collapse text-xs bg-white">
          <thead>
            <tr className="border-b border-gray-200 text-gray-500 font-bold">
              <th className="p-3 bg-gray-50 w-40 align-top uppercase tracking-wider text-[10px]">Attribute</th>
              {properties.map((item) => {
                const cover =
                  item.image_url && item.image_url.trim()
                    ? item.image_url
                    : getCategoryFallbackImage(item.category, item.sub_category)
                return (
                  <th key={item.id} className="p-3 bg-slate-50 min-w-[220px] max-w-[260px] align-top space-y-2">
                    <div className="relative h-28 w-full rounded-xl overflow-hidden bg-slate-200 border border-gray-200">
                      <Image
                        src={cover}
                        alt={item.title}
                        fill
                        sizes="240px"
                        unoptimized
                        className="object-cover"
                      />
                      {onRemove && (
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.title}`}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/90 text-gray-700 hover:text-rose-600 shadow-xs cursor-pointer"
                          title="Remove from comparison"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="font-extrabold text-[#0F2D4A] text-sm line-clamp-2">{item.title}</div>
                  </th>
                )
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 text-gray-700">
            <tr className={catDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Category &amp; Deal {catDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => (
                <td key={item.id} className="p-3 capitalize">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="neutral">{item.sub_category || item.category}</Badge>
                    <Badge variant="emerald">{item.listing_type}</Badge>
                  </div>
                </td>
              ))}
            </tr>

            <tr className={priceDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Price / Rate {priceDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => {
                const isBest = allSameType && properties.length > 1 && Number(item.price) === lowestPrice
                return (
                  <td key={item.id} className="p-3 font-black text-sm text-[#0F2D4A]">
                    <span>{formatPrice(item.price, item.listing_type)}</span>
                    {isBest && (
                      <span className="ml-1.5 inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" /> Lowest
                      </span>
                    )}
                  </td>
                )
              })}
            </tr>

            <tr className={locDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Location {locDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => (
                <td key={item.id} className="p-3">
                  <span className="flex items-center gap-1 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                    {[item.locality, item.city, item.state].filter(Boolean).join(', ')}
                  </span>
                </td>
              ))}
            </tr>

            <tr className={areaDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Area Size {areaDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => {
                const isLargest =
                  properties.length > 1 && largestArea > 0 && Number(item.area_sqft || 0) === largestArea
                return (
                  <td key={item.id} className="p-3 font-bold">
                    {item.area_sqft && item.area_sqft > 0 ? (
                      <>
                        {item.area_sqft.toLocaleString('en-IN')} sq.ft
                        {isLargest && (
                          <span className="ml-1.5 text-[10px] font-bold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded-full">
                            Largest
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="text-gray-400 font-normal">Not specified</span>
                    )}
                  </td>
                )
              })}
            </tr>

            <tr className={bedDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Bedrooms / Baths {bedDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => {
                const isNonBedCat = item.category === 'land' || item.category === 'commercial'
                if (isNonBedCat && !item.bedrooms && !item.bathrooms) {
                  return (
                    <td key={item.id} className="p-3 text-gray-400">
                      Not applicable ({item.sub_category || item.category})
                    </td>
                  )
                }
                return (
                  <td key={item.id} className="p-3">
                    {item.bedrooms && item.bedrooms > 0 ? `${item.bedrooms} BHK` : 'Not specified'} •{' '}
                    {item.bathrooms && item.bathrooms > 0 ? `${item.bathrooms} Bath` : 'Not specified'}
                  </td>
                )
              })}
            </tr>

            <tr>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">Furnishing &amp; Parking</td>
              {properties.map((item) => (
                <td key={item.id} className="p-3 capitalize">
                  {[
                    item.furnishing ? item.furnishing.replace(/-/g, ' ') : null,
                    item.parking || null,
                  ]
                    .filter(Boolean)
                    .join(' • ') || <span className="text-gray-400 normal-case">Not specified</span>}
                </td>
              ))}
            </tr>

            <tr className={amenDiffers ? 'bg-amber-50/30' : ''}>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">
                Amenities {amenDiffers && <span className="block text-[9px] text-amber-700 font-bold">Differs</span>}
              </td>
              {properties.map((item) => (
                <td key={item.id} className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {item.amenities && item.amenities.length > 0 ? (
                      item.amenities.slice(0, 6).map((a, i) => (
                        <span key={i} className="px-1.5 py-0.5 bg-slate-100 rounded text-[10px]">
                          {a}
                        </span>
                      ))
                    ) : (
                      <span className="text-gray-400">Not specified</span>
                    )}
                  </div>
                </td>
              ))}
            </tr>

            {showWsmRow && (
              <tr className="bg-emerald-50/30">
                <td className="p-3 font-semibold text-[#0F2D4A] bg-gray-50">WSM Match Score</td>
                {matchResults.map((m, idx) => (
                  <td key={properties[idx].id} className="p-3">
                    {m.isStrictFilterMatch ? (
                      <div className="space-y-0.5">
                        <Badge variant="mint" className="font-extrabold">
                          {m.score}% Match
                        </Badge>
                        <p className="text-[10px] text-gray-500">{m.explanation}</p>
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400">Outside active search filter</span>
                    )}
                  </td>
                ))}
              </tr>
            )}

            <tr>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">Listing Verification</td>
              {properties.map((item) => (
                <td key={item.id} className="p-3">
                  {!item.is_demo && item.verification_stage === 'approved' ? (
                    <Badge variant="mint" className="text-[10px] gap-1">
                      <ShieldCheck className="w-3 h-3 text-[#10B981]" /> Admin Verified
                    </Badge>
                  ) : (
                    <Badge variant="neutral" className="text-[10px]">
                      {item.is_demo ? 'Published Listing' : 'Owner-submitted listing'}
                    </Badge>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3 font-semibold text-gray-500 bg-gray-50">Actions</td>
              {properties.map((item) => (
                <td key={item.id} className="p-3">
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/property/${item.id}`}
                      className={buttonVariants({ variant: 'primary', size: 'sm', className: 'flex-1 font-bold' })}
                    >
                      View Details
                    </Link>
                    <SharePropertyControl
                      id={item.id}
                      title={item.title}
                      price={item.price}
                      listingType={item.listing_type}
                      city={item.city}
                      locality={item.locality}
                      compact
                      className="border border-gray-200 rounded-full"
                    />
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

interface CompareModalProps {
  isOpen: boolean
  onClose: () => void
  properties: PropertyCompareItem[]
  onRemove?: (id: string) => void
  onRemoveProperty?: (id: string) => void
  onClearAll?: () => void
  preferences?: MatchSearchPreferences | null
}

export function CompareModal({
  isOpen,
  onClose,
  properties,
  onRemove,
  onRemoveProperty,
  onClearAll,
  preferences,
}: CompareModalProps) {
  if (!isOpen) return null

  const handleRemove = (id: string) => {
    if (onRemove) onRemove(id)
    if (onRemoveProperty) onRemoveProperty(id)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-6xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-gray-200 p-5 sm:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div>
            <Badge variant="mint" className="mb-1 gap-1">
              <Scale className="w-3.5 h-3.5 text-[#10B981]" /> Smart Property Comparison (2–4 Listings)
            </Badge>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F2D4A]">
              Side-by-Side Comparison ({properties.length} of 4)
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/compare"
              onClick={onClose}
              className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold text-xs hidden sm:inline-flex' })}
            >
              Open Full Page
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close comparison modal"
              className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        <PropertyComparisonTable
          properties={properties}
          onRemove={handleRemove}
          onClearAll={onClearAll}
          preferences={preferences}
        />
      </div>
    </div>
  )
}
