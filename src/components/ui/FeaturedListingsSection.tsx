'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Building2, Compass } from 'lucide-react'
import { PropertyCard, PropertyItem } from './PropertyCard'
import { PropertyCardSkeleton } from './Skeleton'
import { buttonVariants } from './Button'
import { ScrollReveal } from './ScrollReveal'

let cachedFeatured: { items: PropertyItem[]; ts: number } | null = null

export function FeaturedListingsSection() {
  const [listings, setListings] = useState<PropertyItem[]>(() =>
    cachedFeatured ? cachedFeatured.items : []
  )
  const [loading, setLoading] = useState(() => !cachedFeatured)

  useEffect(() => {
    if (cachedFeatured && Date.now() - cachedFeatured.ts < 5000) {
      return
    }
    let active = true
    async function loadFeatured() {
      try {
        const res = await fetch('/api/properties?limit=3&sort_by=newest')
        if (res.ok && active) {
          const data = await res.json()
          const items = data.properties || []
          cachedFeatured = { items, ts: Date.now() }
          setListings(items)
        }
      } catch {
        // Graceful empty fallback if API is temporarily unavailable
      } finally {
        if (active) setLoading(false)
      }
    }
    loadFeatured()
    return () => {
      active = false
    }
  }, [])

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <PropertyCardSkeleton />
        <PropertyCardSkeleton />
        <PropertyCardSkeleton />
      </div>
    )
  }

  if (listings.length === 0) {
    return (
      <div className="bg-slate-50/80 border-2 border-dashed border-gray-200 rounded-3xl p-10 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
          <Building2 className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-lg font-extrabold text-[#0F2D4A]">No Real Properties Published Yet</h3>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            PropNexa only displays genuine owner-created listings. Register as a Property Owner to publish your first listing, or use our guided search wizard to save your requirements.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row justify-center gap-3 pt-1">
          <Link
            href="/explore"
            className={buttonVariants({ variant: 'primary', size: 'sm', className: 'font-bold gap-1.5 w-full sm:w-auto' })}
          >
            <Building2 className="w-4 h-4 text-[#10B981]" /> Explore Properties
          </Link>
          <Link
            href="/explore?mode=wizard"
            className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold gap-1.5 w-full sm:w-auto' })}
          >
            <Compass className="w-4 h-4 text-[#10B981]" /> Find My Ideal Property
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {listings.map((prop, idx) => (
        <ScrollReveal key={prop.id} delayMs={idx * 90}>
          <PropertyCard property={prop} priority={idx < 3} />
        </ScrollReveal>
      ))}
    </div>
  )
}
