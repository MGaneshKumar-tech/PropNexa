'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { MapPin, Bed, Bath, Maximize, ShieldCheck, Heart, Layers } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'

import { PropertyCompareItem } from '@/components/ui/CompareModal'

export interface PropertyItem {
  id: string
  title: string
  category: string
  sub_category?: string
  listing_type: string
  price: number
  area_sqft: number
  bedrooms?: number
  bathrooms?: number
  city: string
  address?: string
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
  className?: string
}

const DEFAULT_PROPERTY_IMAGE = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80'

export function PropertyCard({
  property,
  isCompared = false,
  onToggleCompare,
  onToggleFavorite,
  className = '',
}: PropertyCardProps) {
  const [imgSrc, setImgSrc] = useState(property.image_url || DEFAULT_PROPERTY_IMAGE)
  const [isFav, setIsFav] = useState(property.is_favorite || false)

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
    if (onToggleCompare) {
      onToggleCompare(property)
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

  return (
    <div
      className={`group bg-white rounded-2xl border border-gray-100 shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col overflow-hidden ${className}`}
    >
      {/* Image Header with Badges & Action Buttons */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        <img
          src={imgSrc}
          alt={property.title}
          onError={() => setImgSrc(DEFAULT_PROPERTY_IMAGE)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent opacity-80" />

        {/* Badges Overlay */}
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
          {property.is_demo ? (
            <span className="bg-amber-500/90 backdrop-blur-md text-white px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
              Benchmark Demo
            </span>
          ) : (
            <Badge variant="mint" className="gap-1 shadow-xs backdrop-blur-md bg-white/90">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
              Verified
            </Badge>
          )}
          <span className="bg-[#0F2D4A]/80 backdrop-blur-md text-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
            {property.listing_type}
          </span>
        </div>

        {/* Favorite & Compare Action Overlay */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          {onToggleCompare && (
            <button
              type="button"
              onClick={handleCompareClick}
              title={isCompared ? 'Remove from Compare' : 'Compare Property'}
              className={`p-2 rounded-full backdrop-blur-md transition-all ${
                isCompared
                  ? 'bg-[#10B981] text-white'
                  : 'bg-white/80 text-gray-700 hover:bg-white hover:text-[#0F2D4A]'
              }`}
            >
              <Layers className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={handleFavoriteClick}
            title={isFav ? 'Remove from Favorites' : 'Add to Favorites'}
            className={`p-2 rounded-full backdrop-blur-md transition-all ${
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
            <span className="truncate">{property.city}</span>
          </div>

          <h3 className="font-bold text-[#0F2D4A] text-base group-hover:text-[#10B981] transition-colors line-clamp-2 leading-snug">
            {property.title}
          </h3>
        </div>

        {/* Key Specs */}
        <div className="grid grid-cols-3 gap-2 py-2.5 px-3 bg-slate-50 rounded-xl text-xs font-semibold text-gray-700">
          {property.bedrooms !== undefined && property.bedrooms > 0 ? (
            <div className="flex items-center gap-1.5">
              <Bed className="w-3.5 h-3.5 text-gray-400" />
              <span>{property.bedrooms} Bed</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-gray-400">
              <span>N/A</span>
            </div>
          )}

          {property.bathrooms !== undefined && property.bathrooms > 0 ? (
            <div className="flex items-center gap-1.5">
              <Bath className="w-3.5 h-3.5 text-gray-400" />
              <span>{property.bathrooms} Bath</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-gray-400">
              <span>N/A</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 justify-end">
            <Maximize className="w-3.5 h-3.5 text-gray-400" />
            <span>{property.area_sqft} sqft</span>
          </div>
        </div>

        {/* Action Button */}
        <Link href={`/property/${property.id}`} className="block w-full">
          <Button variant="outline" size="sm" className="w-full font-bold group-hover:border-[#10B981] group-hover:text-[#10B981]">
            View Details
          </Button>
        </Link>
      </div>
    </div>
  )
}
