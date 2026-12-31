'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { Sparkles, Clock, Trash2, ArrowRight, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { PropertyCard, type PropertyItem } from './PropertyCard'
import { Badge } from './Badge'
import { Button, buttonVariants } from './Button'
import { computeExplainableWsmMatch, type MatchSearchPreferences } from '@/lib/algorithms/explainableMatch'

interface RecentPropertyItem extends PropertyItem {
  viewed_at?: string
}

export function HomePersonalizedSection() {
  const [isCustomer, setIsCustomer] = useState(false)
  const [recItems, setRecItems] = useState<Array<{ property: PropertyItem; match: ReturnType<typeof computeExplainableWsmMatch> }>>([])
  const [activePrefSummary, setActivePrefSummary] = useState<string | null>(null)
  const [recentItems, setRecentItems] = useState<RecentPropertyItem[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let active = true

    async function loadPersonalized() {
      try {
        const supabase = createClient()
        const {
          data: { session },
        } = await supabase.auth.getSession()
        if (!session?.user || !active) {
          setLoaded(true)
          return
        }

        const [reqRes, recViewRes, propsRes] = await Promise.all([
          fetch('/api/requirements').catch(() => null),
          fetch('/api/recently-viewed').catch(() => null),
          fetch('/api/properties?limit=36&sort_by=newest').catch(() => null),
        ])

        if (!active) return

        if (recViewRes && recViewRes.ok) {
          const vData = await recViewRes.json().catch(() => ({}))
          if (Array.isArray(vData.items)) setRecentItems(vData.items.slice(0, 4))
        }

        if (reqRes && reqRes.ok && propsRes && propsRes.ok) {
          setIsCustomer(true)
          const rData = await reqRes.json().catch(() => ({}))
          const pData = await propsRes.json().catch(() => ({}))
          const activeReq = (rData.requirements || [])[0]
          const catalog: PropertyItem[] = pData.properties || []

          if (activeReq && catalog.length > 0) {
            const prefs: MatchSearchPreferences = {
              category: activeReq.category,
              sub_category: activeReq.property_type || undefined,
              listing_type: activeReq.transaction_type,
              city: activeReq.city,
              locality: activeReq.locality || undefined,
              min_price: Number(activeReq.min_budget) || undefined,
              max_price: Number(activeReq.max_budget) || undefined,
              flexible_budget: Boolean(activeReq.flexible_budget),
              bedrooms: Number(activeReq.bedrooms) || undefined,
              amenities: Array.isArray(activeReq.amenities) ? activeReq.amenities : [],
            }
            setActivePrefSummary(
              `${activeReq.property_type || activeReq.category} • ${activeReq.transaction_type.toUpperCase()} in ${activeReq.city}`
            )

            const evaluated = catalog
              .map((prop) => ({
                property: prop,
                match: computeExplainableWsmMatch(
                  {
                    ...prop,
                    listing_type: prop.listing_type as 'sale' | 'rent' | 'lease',
                    amenities: prop.amenities || [],
                    status: 'published',
                  },
                  prefs
                ),
              }))
              .filter((e) => e.match.hasMeaningfulPreferences && e.match.isStrictFilterMatch && e.match.score > 0)
              .sort((a, b) => b.match.score - a.match.score)
              .slice(0, 3)

            setRecItems(evaluated)
          }
        }
      } catch {
        // Silent progressive enhancement when unauthenticated
      } finally {
        if (active) setLoaded(true)
      }
    }

    loadPersonalized()
    return () => {
      active = false
    }
  }, [])

  const removeRecent = async (id: string) => {
    setRecentItems((prev) => prev.filter((item) => item.id !== id))
    await fetch(`/api/recently-viewed?property_id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {})
  }

  const clearRecent = async () => {
    setRecentItems([])
    await fetch('/api/recently-viewed?all=true', { method: 'DELETE' }).catch(() => {})
  }

  if (!loaded || (!isCustomer && recentItems.length === 0)) {
    return null
  }

  return (
    <div className="space-y-10 mt-12 pt-10 border-t border-gray-100">
      {/* Personalized WSM Recommendations (Only shown for authenticated customers with preferences or CTA) */}
      {isCustomer && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <Badge variant="mint" className="mb-1.5 gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Explainable WSM Recommendations
              </Badge>
              <h3 className="text-xl sm:text-2xl font-extrabold text-[#0F2D4A]">
                Recommended For Your Requirements
              </h3>
              {activePrefSummary && (
                <p className="text-xs text-gray-500 mt-0.5">
                  Calculated using PropNexa WSM weights (30% Location, 30% Budget, 15% Type, 15% Bedrooms, 10% Amenities) for: <strong>{activePrefSummary}</strong>
                </p>
              )}
            </div>
            <Link
              href="/customer?tab=recommendations"
              className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold gap-1 shrink-0' })}
            >
              View All Recommendations <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recItems.map(({ property, match }) => (
                <div key={property.id} className="space-y-2">
                  <PropertyCard
                    property={property}
                    matchScore={match.score}
                    matchSummary={match.explanation}
                  />
                  <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-2.5 text-[11px] space-y-1">
                    <div className="font-bold text-[#0F2D4A]">WSM Breakdown ({match.score}/100)</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-gray-700">
                      {match.contributions.map((c) => (
                        <span key={c.key} className="truncate">
                          {c.label.replace(' match', '')}: <strong>{c.earnedPoints}/{c.maxPoints}</strong>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 bg-slate-50 border border-gray-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <p className="font-bold text-[#0F2D4A] text-sm">No Personalized Requirements Saved Yet</p>
                <p className="text-gray-600 mt-0.5">
                  Set your category, city, and budget preferences in Find My Ideal Property to unlock explainable WSM match breakdowns.
                </p>
              </div>
              <Link
                href="/explore?mode=wizard"
                className={buttonVariants({ variant: 'primary', size: 'sm', className: 'font-bold shrink-0' })}
              >
                Set Preferences
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Recently Viewed Properties Strip */}
      {recentItems.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-[#0F2D4A] flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#10B981]" /> Recently Viewed Properties
              </h3>
              <p className="text-xs text-gray-500">Pick up right where you left off (private to your account).</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={clearRecent} className="text-xs font-bold gap-1">
              <Trash2 className="w-3.5 h-3.5 text-rose-500" /> Clear History
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentItems.map((prop) => (
              <div key={prop.id} className="relative">
                <button
                  type="button"
                  onClick={() => removeRecent(prop.id)}
                  aria-label={`Remove ${prop.title} from history`}
                  title="Remove from recently viewed"
                  className="absolute -top-2 -right-2 z-20 p-1 rounded-full bg-white border border-gray-200 shadow-xs text-gray-500 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <PropertyCard property={prop} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
