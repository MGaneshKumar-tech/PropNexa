'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Search, SlidersHorizontal } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/Button'
import { SmartSearchInput } from '@/components/ui/SmartSearchInput'
import type { SearchSuggestionItem } from '@/app/api/search/suggestions/route'

export function HomeHeroSearchForm() {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [dealType, setDealType] = useState('all')

  const buildExploreUrl = (overrides?: Partial<SearchSuggestionItem['params']>) => {
    const params = new URLSearchParams()
    const finalQ = overrides?.q ?? query.trim()
    const finalCat = overrides?.category ?? (category !== 'all' ? category : '')
    const finalSub = overrides?.sub_category ?? ''
    const finalCity = overrides?.city ?? ''
    const finalType = overrides?.listing_type ?? (dealType !== 'all' ? dealType : '')

    if (finalQ) params.set('q', finalQ)
    if (finalCat) params.set('category', finalCat)
    if (finalSub) params.set('sub_category', finalSub)
    if (finalCity) params.set('city', finalCity)
    if (finalType) params.set('type', finalType)

    const qs = params.toString()
    return qs ? `/explore?${qs}` : '/explore'
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    router.push(buildExploreUrl())
  }

  const handleSelectSuggestion = (item: SearchSuggestionItem) => {
    setQuery(item.label)
    if (item.params.category) setCategory(item.params.category)
    if (item.params.listing_type) setDealType(item.params.listing_type)
    router.push(
      buildExploreUrl({
        q: item.params.q ?? '',
        category: item.params.category,
        sub_category: item.params.sub_category,
        city: item.params.city,
        listing_type: item.params.listing_type,
      })
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white p-3 sm:p-4 rounded-2xl shadow-xl border border-gray-100/80 max-w-2xl mx-auto lg:mx-0 space-y-3"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">
            Location / Property
          </label>
          <SmartSearchInput
            value={query}
            onChange={setQuery}
            onSelectSuggestion={handleSelectSuggestion}
            placeholder="Land in Sivakasi, Chennai..."
            inputClassName="w-full text-xs bg-gray-50 rounded-xl pl-8 pr-7 py-2 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#10B981] text-gray-800 placeholder-gray-400 font-medium"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full text-xs bg-gray-50 rounded-xl px-3 py-2 border border-gray-200 focus:outline-none text-gray-800 font-medium cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="residential">Residential</option>
            <option value="commercial">Commercial</option>
            <option value="land">Plots &amp; Land</option>
            <option value="other">Warehouse / Farm</option>
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 ml-1">
            Listing Type
          </label>
          <select
            value={dealType}
            onChange={(e) => setDealType(e.target.value)}
            className="w-full text-xs bg-gray-50 rounded-xl px-3 py-2 border border-gray-200 focus:outline-none text-gray-800 font-medium cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="sale">For Sale</option>
            <option value="rent">For Rent</option>
            <option value="lease">Long Lease</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <Button type="submit" variant="secondary" size="lg" className="flex-1 font-bold shadow-md gap-2">
          <Search className="w-5 h-5" />
          Search Properties
        </Button>
        <Link
          href="/how-it-works"
          className={buttonVariants({
            variant: 'outline',
            size: 'lg',
            className: 'font-bold border-[#0F2D4A]/20 text-[#0F2D4A] gap-1.5',
          })}
        >
          <SlidersHorizontal className="w-4 h-4 text-[#10B981]" />
          Algorithm Sandbox
        </Link>
      </div>
    </form>
  )
}
