'use client'

import React, { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { Building2, Compass, AlertCircle, RotateCcw } from 'lucide-react'
import { PropertyCard, PropertyItem } from './PropertyCard'
import { PropertyCardSkeleton } from './Skeleton'
import { Button, buttonVariants } from './Button'
import { ScrollReveal } from './ScrollReveal'

let cachedFeatured: { items: PropertyItem[]; ts: number } | null = null

export function FeaturedListingsSection() {
  const [listings, setListings] = useState<PropertyItem[]>(() =>
    cachedFeatured ? cachedFeatured.items : []
  )
  const [loading, setLoading] = useState(() => !cachedFeatured)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const loadFeatured = useCallback(async (force = false) => {
    if (!force && cachedFeatured && Date.now() - cachedFeatured.ts < 5000) {
      setListings(cachedFeatured.items)
      setErrorMsg(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setErrorMsg(null)
    try {
      const res = await fetch('/api/properties?limit=3&sort_by=newest')
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            'Unable to reach property listings right now. Please try again in a moment.'
        )
        return
      }
      const items = data.properties || []
      cachedFeatured = { items, ts: Date.now() }
      setListings(items)
    } catch {
      setErrorMsg('Unable to reach property listings right now. Please check your connection and retry.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadFeatured(false)
  }, [loadFeatured])

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <PropertyCardSkeleton />
        <PropertyCardSkeleton />
        <PropertyCardSkeleton />
      </div>
    )
  }

  if (errorMsg) {
    return (
      <div className="bg-rose-50/70 border border-rose-200 rounded-3xl p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </div>
        <div className="space-y-1 max-w-lg mx-auto">
          <h3 className="text-base font-extrabold text-[#0F2D4A]">Property Service Temporarily Unavailable</h3>
          <p className="text-xs sm:text-sm text-rose-800">{errorMsg}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => loadFeatured(true)}
          className="bg-white font-bold gap-1.5"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Retry Loading Properties
        </Button>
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
          <h3 className="text-lg font-extrabold text-[#0F2D4A]">No Properties Published Yet</h3>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            Register as a Property Owner to publish your first listing, or use our guided search wizard to save your requirements.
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
