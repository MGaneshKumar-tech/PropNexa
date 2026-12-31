'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Bed, Bath, Maximize, ShieldCheck, Heart, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { buttonVariants } from '@/components/ui/Button'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'
import { SharePropertyControl } from '@/components/ui/SharePropertyControl'
import { useCompare } from '@/components/providers/CompareProvider'

import { PropertyCompareItem } from '@/components/ui/CompareModal'

export interface PropertyItem {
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
  address?: string
  amenities?: string[]
  verification_stage?: string
  image_url?: string
  is_favorite?: boolean
  is_demo?: boolean
}

interface PropertyCardProps {
  property: PropertyItem
  isCompared?: boolean
  onToggleCompare?: (property: PropertyCompareItem) => void
  onToggleFavorite?: (id: string) => void
  matchScore?: number | null
  matchSummary?: string
  detailHref?: string
  priority?: boolean
  className?: string
}

const DEFAULT_PROPERTY_IMAGE = '/images/property-fallback.svg'

const canOptimizeCardImage = (url: string) =>
  url.startsWith('/') && !url.endsWith('.svg')

export const PropertyCard = React.memo(function PropertyCard({
  property,
  isCompared,
  onToggleCompare,
  onToggleFavorite,
  matchScore,
  matchSummary,
  detailHref,
  priority = false,
  className = '',
}: PropertyCardProps) {
  const compareCtx = useCompare()
  const resolvedIsCompared = isCompared ?? (compareCtx ? compareCtx.isCompared(property.id) : false)
  const resolvedToggleCompare = onToggleCompare ?? compareCtx?.toggleCompare

  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const fallbackImage = getCategoryFallbackImage(property.category, property.sub_category)
  const rawImg = property.image_url && property.image_url.trim() ? property.image_url : fallbackImage
  const isFallbackImg = !property.image_url?.trim() || failedSrc === rawImg
  const imgSrc = isFallbackImg ? fallbackImage : rawImg
  const [isFav, setIsFav] = useState(property.is_favorite || false)

  React.useEffect(() => {
    setIsFav(Boolean(property.is_favorite))
  }, [property.is_favorite])

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsFav(!isFav)
    if (onToggleFavorite) {
      onToggleFavorite(property.id)
    }
  }

  const handleCompareClick = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (resolvedToggleCompare) {
      resolvedToggleCompare(property)
    }
  }

  const formatPrice = (price: number, type: string) => {
    const formatted = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price)

    if (type === 'rent') return `${formatted} / mo`
    if (type === 'lease') return `${formatted} / yr`
    return formatted
  }

  const specChips: Array<{ key: string; icon: React.ReactNode; label: string }> = []
  if (typeof property.bedrooms === 'number' && property.bedrooms > 0) {
    specChips.push({
      key: 'beds',
      icon: <Bed className="w-3.5 h-3.5 text-gray-400 shrink-0" />,
      label: `${property.bedrooms} Bed`,
    })
  }
  if (typeof property.bathrooms === 'number' && property.bathrooms > 0) {
    specChips.push({
      key: 'baths',
      icon: <Bath className="w-3.5 h-3.5 text-gray-400 shrink-0" />,
      label: `${property.bathrooms} Bath`,
    })
  }
  if (typeof property.area_sqft === 'number' && property.area_sqft > 0) {
    specChips.push({
      key: 'area',
      icon: <Maximize className="w-3.5 h-3.5 text-gray-400 shrink-0" />,
      label: `${property.area_sqft.toLocaleString('en-IN')} sqft`,
    })
  }

  const isAdminApproved = !property.is_demo && property.verification_stage === 'approved'

  return (
    <div
      className={`group bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden ${className}`}
    >
      {/* Image Header with Single Cover Photo, Badges & Action Buttons */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <Image
          src={imgSrc}
          alt={property.title}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          unoptimized={!canOptimizeCardImage(imgSrc)}
          onError={() => {
            if (imgSrc !== fallbackImage) setFailedSrc(rawImg)
          }}
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          priority={priority}
          loading={priority ? undefined : 'lazy'}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent opacity-80" />
        {isFallbackImg && (
          <span className="absolute top-3 right-14 z-10 bg-slate-900/80 text-slate-200 px-2 py-0.5 rounded-md text-[10px] font-semibold">
            Fallback Preview
          </span>
        )}

        {/* Badges Overlay */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
          {isAdminApproved ? (
            <Badge variant="mint" className="gap-1 shadow-xs backdrop-blur-md bg-white/90">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              Verified
            </Badge>
          ) : property.is_demo ? (
            <Badge variant="neutral" className="shadow-xs backdrop-blur-md bg-white/90 text-[#0F2D4A]">
              {property.sub_category || property.category}
            </Badge>
          ) : (
            <Badge variant="neutral" className="gap-1 shadow-xs backdrop-blur-md bg-white/90 text-[#0F2D4A]">
              Owner Listed
            </Badge>
          )}
          <span className="bg-[#0F2D4A]/80 backdrop-blur-md text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
            {property.listing_type}
          </span>
          {typeof matchScore === 'number' && matchScore > 0 && (
            <span
              title={matchSummary || `${matchScore}% WSM Match`}
              className="bg-[#10B981]/95 backdrop-blur-md text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shadow-xs"
            >
              {matchScore}% Match
            </span>
          )}
        </div>

        {/* Share & Favorite Action Overlay */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          <SharePropertyControl
            id={property.id}
            title={property.title}
            price={property.price}
            listingType={property.listing_type}
            city={property.city}
            locality={property.locality}
            compact
          />

          <button
            type="button"
            onClick={handleFavoriteClick}
            title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
            className={`p-2 rounded-full backdrop-blur-md transition-all cursor-pointer ${
              isFav
                ? 'bg-rose-500 text-white'
                : 'bg-white/80 text-gray-700 hover:bg-white hover:text-rose-500'
            }`}
          >
            <Heart className={`w-4 h-4 ${isFav ? 'fill-white' : ''}`} />
          </button>
        </div>

        {/* Bottom Price Overlay */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white z-10">
          <span className="text-base font-extrabold drop-shadow-md">
            {formatPrice(property.price, property.listing_type)}
          </span>
          <span className="text-[11px] font-semibold text-slate-200 capitalize bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded-md">
            {property.category}
          </span>
        </div>
      </div>

      {/* Content Section */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center text-xs text-gray-500 font-medium gap-1 mb-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
            <span className="truncate">
              {property.locality ? `${property.locality}, ${property.city}` : property.city}
            </span>
          </div>

          <h3 className="font-bold text-[#0F2D4A] text-base group-hover:text-[#10B981] transition-colors line-clamp-2 leading-snug">
            {property.title}
          </h3>
        </div>

        {/* Key Specs (Render strictly only owner-provided attributes) */}
        {specChips.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 px-3 bg-slate-50 rounded-xl text-xs font-semibold text-gray-700">
            {specChips.map((chip) => (
              <div key={chip.key} className="flex items-center gap-1.5">
                {chip.icon}
                <span>{chip.label}</span>
              </div>
            ))}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <Link
            href={detailHref || `/property/${property.id}`}
            className={buttonVariants({
              variant: 'outline',
              size: 'sm',
              className: 'flex-1 font-bold group-hover:border-[#10B981] group-hover:text-[#10B981]',
            })}
          >
            View Details
          </Link>

          {resolvedToggleCompare && (
            <button
              type="button"
              onClick={handleCompareClick}
              aria-pressed={resolvedIsCompared}
              aria-label={resolvedIsCompared ? 'Remove from Compare' : 'Add to Compare'}
              title={resolvedIsCompared ? 'Remove from Compare' : 'Add to Compare'}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold border transition-all cursor-pointer shrink-0 ${
                resolvedIsCompared
                  ? 'bg-[#10B981] text-white border-[#10B981] shadow-xs hover:bg-[#059669]'
                  : 'bg-slate-50 text-[#0F2D4A] border-gray-200 hover:bg-white hover:border-[#0F2D4A]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>{resolvedIsCompared ? 'Added to Compare' : 'Compare'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
})
