'use client'

import React, { useState, useEffect, Suspense, useCallback, useRef } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { useSearchParams } from 'next/navigation'
import {
  Search,
  Filter,
  Building2,
  Layers,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  Bell,
  BookmarkPlus,
} from 'lucide-react'
import { getCategoryForSubCategory } from '@/lib/search/nlRequirementExtractor'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { PropertyCard } from '@/components/ui/PropertyCard'
import type { PropertyCompareItem } from '@/components/ui/CompareModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { PropertyCardSkeleton } from '@/components/ui/Skeleton'
import { ScrollReveal } from '@/components/ui/ScrollReveal'
import { SmartSearchInput } from '@/components/ui/SmartSearchInput'
import { useCompare } from '@/components/providers/CompareProvider'
import { computeExplainableWsmMatch, type MatchSearchPreferences } from '@/lib/algorithms/explainableMatch'
import type { SearchSuggestionItem } from '@/app/api/search/suggestions/route'
import { createClient } from '@/lib/supabase/client'

const FindIdealPropertyWizard = dynamic(
  () => import('@/components/ui/FindIdealPropertyWizard').then((m) => m.FindIdealPropertyWizard),
  {
    loading: () => (
      <div className="p-10 bg-white rounded-3xl border border-gray-100 text-center text-xs text-gray-500">
        Loading matching wizard...
      </div>
    ),
  }
)

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

const COMMON_AMENITIES = [
  'Power Backup',
  'Covered Car Parking',
  'Security Guard',
  'Elevator / Lift',
  'Gym / Fitness Room',
  '24/7 Water Supply',
]

function ExploreContent() {
  const searchParams = useSearchParams()
  const initialCategory = searchParams?.get('category') || ''
  const initialSubCategory = searchParams?.get('sub_category') || ''
  const initialType = searchParams?.get('type') || searchParams?.get('listing_type') || ''
  const initialCity = searchParams?.get('city') || ''
  const initialQuery = searchParams?.get('q') || ''
  const initialWizard =
    searchParams?.get('mode') === 'wizard' || searchParams?.get('wizard') === 'open'

  const [keyword, setKeyword] = useState(initialQuery)
  const [city, setCity] = useState(initialCity)
  const [category, setCategory] = useState(initialCategory === 'all' ? '' : initialCategory)
  const [subCategory, setSubCategory] = useState(initialSubCategory)
  const [listingType, setListingType] = useState(initialType === 'all' ? '' : initialType)
  const [minPrice, setMinPrice] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [bedrooms, setBedrooms] = useState('')
  const [bathrooms, setBathrooms] = useState('')
  const [minArea, setMinArea] = useState('')
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([])
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(12)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false)
  const [isWizardActive, setIsWizardActive] = useState(initialWizard)

  const [favorites, setFavorites] = useState<string[]>([])
  const compareCtx = useCompare()
  const compareItems = compareCtx?.compareItems || []
  const [isSavingSearch, setIsSavingSearch] = useState(false)
  const [saveSearchFeedback, setSaveSearchFeedback] = useState<{ ok: boolean; text: string } | null>(null)
  const [liveProperties, setLiveProperties] = useState<PropertyCompareItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchError, setSearchError] = useState<string | null>(null)

  const debouncedKeyword = useDebouncedValue(keyword, 300)
  const debouncedMinPrice = useDebouncedValue(minPrice, 300)
  const debouncedMaxPrice = useDebouncedValue(maxPrice, 300)
  const debouncedMinArea = useDebouncedValue(minArea, 300)
  const abortRef = useRef<AbortController | null>(null)
  const lastQueryKeyRef = useRef<string>('')

  const setActiveComparePrefs = compareCtx?.setActivePreferences
  const activeMatchPrefs: MatchSearchPreferences = React.useMemo(
    () => ({
      q: debouncedKeyword.trim() || undefined,
      city: city.trim() || undefined,
      category: category || undefined,
      sub_category: subCategory || undefined,
      listing_type: listingType || undefined,
      min_price: debouncedMinPrice ? Number(debouncedMinPrice) : undefined,
      max_price: debouncedMaxPrice ? Number(debouncedMaxPrice) : undefined,
      bedrooms: bedrooms ? Number(bedrooms) : undefined,
      amenities: selectedAmenities,
    }),
    [
      debouncedKeyword,
      city,
      category,
      subCategory,
      listingType,
      debouncedMinPrice,
      debouncedMaxPrice,
      bedrooms,
      selectedAmenities,
    ]
  )

  useEffect(() => {
    if (setActiveComparePrefs) {
      setActiveComparePrefs(activeMatchPrefs)
    }
  }, [activeMatchPrefs, setActiveComparePrefs])

  useEffect(() => {
    const modeWizard = searchParams?.get('mode') === 'wizard' || searchParams?.get('wizard') === 'open'
    setIsWizardActive(modeWizard)
  }, [searchParams])

  const fetchProperties = useCallback(async (forceRefresh = false) => {
    const params = new URLSearchParams()
    if (debouncedKeyword.trim()) params.set('q', debouncedKeyword.trim())
    if (city.trim()) params.set('city', city.trim())
    if (category) params.set('category', category)
    if (subCategory) params.set('sub_category', subCategory)
    if (listingType) params.set('listing_type', listingType)
    if (debouncedMinPrice) params.set('min_price', debouncedMinPrice)
    if (debouncedMaxPrice) params.set('max_price', debouncedMaxPrice)
    if (bedrooms) params.set('bedrooms', bedrooms)
    if (bathrooms) params.set('bathrooms', bathrooms)
    if (debouncedMinArea) params.set('min_area', debouncedMinArea)
    if (selectedAmenities.length > 0) params.set('amenities', selectedAmenities.join(','))
    params.set('sort_by', sortBy)
    params.set('page', String(page))
    params.set('limit', String(limit))

    const queryKey = params.toString()
    if (!forceRefresh && queryKey === lastQueryKeyRef.current) {
      return
    }
    lastQueryKeyRef.current = queryKey

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setIsLoading(true)
    setSearchError(null)
    try {
      const res = await fetch(`/api/properties?${queryKey}`, { signal: controller.signal })
      if (res.ok) {
        const data = await res.json()
        const mapped: PropertyCompareItem[] = (data.properties || []).map((p: any) => ({
          id: p.id,
          title: p.title,
          category: p.category,
          sub_category: p.sub_category,
          listing_type: p.listing_type,
          price: Number(p.price),
          area_sqft: typeof p.area_sqft === 'number' && p.area_sqft > 0 ? p.area_sqft : null,
          bedrooms: typeof p.bedrooms === 'number' && p.bedrooms > 0 ? p.bedrooms : null,
          bathrooms: typeof p.bathrooms === 'number' && p.bathrooms > 0 ? p.bathrooms : null,
          city: p.city,
          state: p.state || '',
          locality: p.locality || '',
          furnishing: p.furnishing || null,
          parking: p.parking || null,
          amenities: Array.isArray(p.amenities) ? p.amenities : [],
          verification_stage: p.verification_stage,
          image_url: p.image_url || '',
          is_demo: Boolean(p.is_demo),
        }))
        setLiveProperties(mapped)
        setTotalCount(data.totalCount || 0)
        setTotalPages(Math.max(1, data.totalPages || 1))
      } else {
        const errData = await res.json().catch(() => ({}))
        setSearchError(errData.error || 'Failed to load published properties.')
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      console.error('Failed to search properties:', err)
      setSearchError('Unable to reach property catalog. Please retry.')
    } finally {
      if (abortRef.current === controller) {
        setIsLoading(false)
      }
    }
  }, [
    debouncedKeyword,
    category,
    subCategory,
    listingType,
    debouncedMinPrice,
    debouncedMaxPrice,
    bedrooms,
    bathrooms,
    debouncedMinArea,
    selectedAmenities,
    sortBy,
    page,
    limit,
  ])

  useEffect(() => {
    fetchProperties()
    return () => abortRef.current?.abort()
  }, [fetchProperties])

  useEffect(() => {
    const supabase = createClient()
    let active = true

    const loadFavsForUser = async (uid: string) => {
      try {
        const { data: saved } = await supabase
          .from('saved_properties')
          .select('property_id')
          .eq('user_id', uid)
        if (active && saved && saved.length > 0) {
          setFavorites(saved.map((s) => s.property_id))
        }
      } catch {
        // Non-blocking
      }
    }

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadFavsForUser(session.user.id)
      }
    })
    return () => {
      active = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  const toggleFavorite = async (id: string) => {
    const isFav = favorites.includes(id)
    setFavorites((prev) => (isFav ? prev.filter((item) => item !== id) : [...prev, id]))

    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (user && id && id.length === 36) {
        if (!isFav) {
          await supabase.from('saved_properties').insert({ user_id: user.id, property_id: id })
        } else {
          await supabase.from('saved_properties').delete().eq('user_id', user.id).eq('property_id', id)
        }
      }
    } catch (err) {
      console.error('Failed to toggle favorite in database:', err)
    }
  }

  const toggleCompare = (item: PropertyCompareItem) => {
    compareCtx?.toggleCompare(item)
  }

  const handleSelectSuggestion = (item: SearchSuggestionItem) => {
    setKeyword(item.params.q ?? '')
    setCity(item.params.city ?? '')
    setCategory(item.params.category ?? '')
    setSubCategory(item.params.sub_category ?? '')
    setListingType(item.params.listing_type ?? '')
    if (item.params.category === 'land' || item.params.category === 'commercial') {
      setBedrooms('')
      setBathrooms('')
    }
    setPage(1)
  }

  const handleSaveCurrentSearch = async () => {
    setSaveSearchFeedback(null)
    setIsSavingSearch(true)
    try {
      const labelParts = [
        subCategory || category || 'Properties',
        listingType ? `for ${listingType.toUpperCase()}` : '',
        city || keyword.trim() || 'All Cities',
        maxPrice ? `<= ₹${Number(maxPrice).toLocaleString('en-IN')}` : '',
      ].filter(Boolean)
      const res = await fetch('/api/saved-searches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: labelParts.join(' '),
          criteria: activeMatchPrefs,
          notify_on_match: true,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 401) {
        setSaveSearchFeedback({
          ok: false,
          text: 'Please sign in as a Customer to save searches and receive property alerts.',
        })
      } else if (!res.ok) {
        setSaveSearchFeedback({ ok: false, text: data.error || 'Could not save search.' })
      } else {
        setSaveSearchFeedback({
          ok: true,
          text: 'Search saved! You will receive in-app alerts when matching properties are published or updated.',
        })
      }
    } catch {
      setSaveSearchFeedback({ ok: false, text: 'Unable to save search right now.' })
    } finally {
      setIsSavingSearch(false)
    }
  }

  const toggleAmenity = (amenity: string) => {
    setPage(1)
    setSelectedAmenities((prev) =>
      prev.includes(amenity) ? prev.filter((a) => a !== amenity) : [...prev, amenity]
    )
  }

  const resetFilters = () => {
    setKeyword('')
    setCity('')
    setCategory('')
    setSubCategory('')
    setListingType('')
    setMinPrice('')
    setMaxPrice('')
    setBedrooms('')
    setBathrooms('')
    setMinArea('')
    setSelectedAmenities([])
    setSortBy('newest')
    setSaveSearchFeedback(null)
    setPage(1)
  }

  const hasActiveFilters = Boolean(
    keyword ||
      city ||
      category ||
      subCategory ||
      listingType ||
      minPrice ||
      maxPrice ||
      bedrooms ||
      bathrooms ||
      minArea ||
      selectedAmenities.length > 0
  )

  return (
    <div className="space-y-8">
      {/* Header Title Section */}
      <ScrollReveal>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-6">
          <div>
            <Badge variant="mint" className="mb-2">
              Live Property Directory
            </Badge>
            <h1 className="text-3xl font-extrabold text-[#0F2D4A]">Explore Published Properties</h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Search residential, commercial, and land properties with strict category/transaction filtering and explainable WSM matching.
            </p>
          </div>

          {compareItems.length > 0 && (
            <Button
              onClick={() => compareCtx?.openCompareModal()}
              variant="secondary"
              className="font-bold gap-2"
            >
              <Layers className="w-4 h-4" />
              Compare ({compareItems.length}/4)
            </Button>
          )}
        </div>
      </ScrollReveal>

      {/* Reverse Property Search Banner */}
      <ScrollReveal delayMs={60}>
        <div className="bg-gradient-to-r from-[#0F2D4A] to-[#17436b] p-6 rounded-3xl text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-sm">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
              <Sparkles className="w-3.5 h-3.5" /> Reverse Property Search
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">Find My Ideal Property</h2>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              Describe your requirements in plain English or use our step-by-step wizard to rank live properties with our Weighted Sum Model (30% Location, 30% Budget, 15% Type, 15% Bedrooms, 10% Amenities).
            </p>
          </div>

          <Button
            onClick={() => setIsWizardActive(!isWizardActive)}
            variant={isWizardActive ? 'secondary' : 'primary'}
            className="font-bold shrink-0 shadow-md gap-2"
          >
            {isWizardActive ? (
              <>
                <Filter className="w-4 h-4" /> Browse All Properties
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Start Guided Search
              </>
            )}
          </Button>
        </div>
      </ScrollReveal>

      {isWizardActive ? (
        <div className="space-y-6">
          <FindIdealPropertyWizard onCompareAdd={toggleCompare} />
        </div>
      ) : (
        <>
          {/* Filter Controls Panel */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {/* Search Input with Smart Search Suggestions */}
              <div className="sm:col-span-2 lg:col-span-2">
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Location / Keyword / Smart Search
                </label>
                <SmartSearchInput
                  value={keyword}
                  onChange={(val) => {
                    setKeyword(val)
                    setPage(1)
                  }}
                  onSelectSuggestion={handleSelectSuggestion}
                  placeholder="e.g. Land in Sivakasi, House for rent, Ooty..."
                />
              </div>

              {/* Category Select */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value
                    setCategory(nextCat)
                    setSubCategory('')
                    if (nextCat === 'land' || nextCat === 'commercial') {
                      setBedrooms('')
                      setBathrooms('')
                    }
                    setPage(1)
                  }}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="">All Categories</option>
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="land">Plots &amp; Land</option>
                  <option value="other">Other (Warehouse / Farm)</option>
                </select>
              </div>

              {/* Sub-Category / Specific Type Select */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Property Type
                </label>
                <select
                  value={subCategory}
                  onChange={(e) => {
                    const nextSub = e.target.value
                    setSubCategory(nextSub)
                    const mappedCat = getCategoryForSubCategory(nextSub)
                    if (mappedCat) {
                      setCategory(mappedCat)
                      if (mappedCat === 'land' || mappedCat === 'commercial') {
                        setBedrooms('')
                        setBathrooms('')
                      }
                    }
                    setPage(1)
                  }}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="">All Property Types</option>
                  <option value="Independent House">Independent House</option>
                  <option value="Apartment">Apartment / Flat</option>
                  <option value="Villa">Villa</option>
                  <option value="Studio">Studio</option>
                  <option value="Residential Plot">Residential Plot / Land</option>
                  <option value="Commercial Land">Commercial Land</option>
                  <option value="Commercial Shop">Commercial Shop</option>
                  <option value="Office Space">Office Space</option>
                  <option value="Showroom">Showroom</option>
                  <option value="Warehouse">Warehouse</option>
                  <option value="Farmhouse">Farmhouse</option>
                  <option value="Guest House">Guest House</option>
                </select>
              </div>

              {/* Listing Type Select */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Transaction Type
                </label>
                <select
                  value={listingType}
                  onChange={(e) => {
                    setListingType(e.target.value)
                    setPage(1)
                  }}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="">All Deal Types</option>
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                  <option value="lease">Long Lease</option>
                </select>
              </div>

              {/* Sort Select */}
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value)
                    setPage(1)
                  }}
                  className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
            </div>

            {/* Expandable Multi-Attribute Filters */}
            {showAdvancedFilters && (
              <div className="pt-4 border-t border-gray-100 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Min Budget (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 10000"
                      value={minPrice}
                      onChange={(e) => {
                        setMinPrice(e.target.value)
                        setPage(1)
                      }}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Max Budget (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 5000000"
                      value={maxPrice}
                      onChange={(e) => {
                        setMaxPrice(e.target.value)
                        setPage(1)
                      }}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Min Bedrooms
                    </label>
                    <select
                      value={bedrooms}
                      onChange={(e) => {
                        setBedrooms(e.target.value)
                        setPage(1)
                      }}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                    >
                      <option value="">Any BHK</option>
                      <option value="1">1+ BHK</option>
                      <option value="2">2+ BHK</option>
                      <option value="3">3+ BHK</option>
                      <option value="4">4+ BHK</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Min Bathrooms
                    </label>
                    <select
                      value={bathrooms}
                      onChange={(e) => {
                        setBathrooms(e.target.value)
                        setPage(1)
                      }}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                    >
                      <option value="">Any</option>
                      <option value="1">1+ Baths</option>
                      <option value="2">2+ Baths</option>
                      <option value="3">3+ Baths</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                      Min Area (Sq.Ft)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 800"
                      value={minArea}
                      onChange={(e) => {
                        setMinArea(e.target.value)
                        setPage(1)
                      }}
                      className="w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                    Required Amenities
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {COMMON_AMENITIES.map((am) => {
                      const active = selectedAmenities.includes(am)
                      return (
                        <button
                          key={am}
                          type="button"
                          onClick={() => toggleAmenity(am)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#0F2D4A] text-white border-[#0F2D4A]'
                              : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-emerald-50'
                          }`}
                        >
                          {am}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Result Stats & Filter Toggle Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 text-xs text-gray-500 font-semibold">
              <div className="flex items-center gap-3 flex-wrap">
                <span>
                  {isLoading
                    ? 'Searching database...'
                    : `Showing ${liveProperties.length} of ${totalCount} published ${totalCount === 1 ? 'listing' : 'listings'}`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  className="text-[#0F2D4A] hover:text-[#10B981] flex items-center gap-1 font-bold cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#10B981]" />
                  {showAdvancedFilters ? 'Hide Advanced Filters' : 'Budget, Rooms, Area & Amenities'}
                </button>
              </div>

              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="text-[#10B981] hover:underline flex items-center gap-1 font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset All Filters
                </button>
              )}

              <div className="flex items-center gap-2 ml-auto">
                <label className="text-[11px] text-gray-400 font-bold uppercase">Per Page</label>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(parseInt(e.target.value, 10))
                    setPage(1)
                  }}
                  className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs font-semibold text-gray-700"
                >
                  <option value={12}>12</option>
                  <option value={24}>24</option>
                  <option value={48}>48</option>
                </select>
              </div>
            </div>

            {hasActiveFilters && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-[11px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-gray-400 uppercase tracking-wider mr-1">Active Criteria:</span>
                  {city.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setCity('')
                        setPage(1)
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#0F2D4A] font-semibold cursor-pointer"
                    >
                      City: {city.trim()} <X className="w-3 h-3" />
                    </button>
                  )}
                  {keyword.trim() && (
                  <button
                    type="button"
                    onClick={() => {
                      setKeyword('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#0F2D4A] font-semibold cursor-pointer"
                  >
                    Search: &ldquo;{keyword.trim()}&rdquo; <X className="w-3 h-3" />
                  </button>
                )}
                {category && (
                  <button
                    type="button"
                    onClick={() => {
                      setCategory('')
                      setSubCategory('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-gray-200 text-[#0F2D4A] font-semibold capitalize cursor-pointer"
                  >
                    Category: {category} <X className="w-3 h-3" />
                  </button>
                )}
                {subCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubCategory('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-gray-200 text-[#0F2D4A] font-semibold cursor-pointer"
                  >
                    Type: {subCategory} <X className="w-3 h-3" />
                  </button>
                )}
                {listingType && (
                  <button
                    type="button"
                    onClick={() => {
                      setListingType('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#0F2D4A] font-semibold capitalize cursor-pointer"
                  >
                    Deal: {listingType} <X className="w-3 h-3" />
                  </button>
                )}
                {(minPrice || maxPrice) && (
                  <button
                    type="button"
                    onClick={() => {
                      setMinPrice('')
                      setMaxPrice('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[#0F2D4A] font-semibold cursor-pointer"
                  >
                    Budget: {minPrice ? `₹${Number(minPrice).toLocaleString('en-IN')}` : '₹0'} –{' '}
                    {maxPrice ? `₹${Number(maxPrice).toLocaleString('en-IN')}` : 'Any'} <X className="w-3 h-3" />
                  </button>
                )}
                {bedrooms && (
                  <button
                    type="button"
                    onClick={() => {
                      setBedrooms('')
                      setPage(1)
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 border border-gray-200 text-[#0F2D4A] font-semibold cursor-pointer"
                  >
                    {bedrooms}+ BHK <X className="w-3 h-3" />
                  </button>
                )}
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isSavingSearch}
                  onClick={handleSaveCurrentSearch}
                  className="font-bold text-xs gap-1.5 border-[#10B981]/50 text-[#0F2D4A] hover:bg-emerald-50 shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5 text-[#10B981]" />
                  {isSavingSearch ? 'Saving...' : 'Save Search & Get Alerts'}
                </Button>
              </div>
            )}

            {saveSearchFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
                  saveSearchFeedback.ok
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border border-amber-200 text-amber-900'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 shrink-0" /> {saveSearchFeedback.text}
                </span>
                <button type="button" onClick={() => setSaveSearchFeedback(null)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {searchError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-800 flex items-center justify-between gap-3">
              <span>{searchError}</span>
              <Button variant="outline" size="sm" onClick={() => fetchProperties(true)} className="bg-white font-bold">
                Retry
              </Button>
            </div>
          )}

          {/* Property Grid or Loading / Empty State */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
            </div>
          ) : liveProperties.length > 0 ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {liveProperties.map((property, idx) => {
                  const isFav = favorites.includes(property.id)
                  const isCompared = compareItems.some((p) => p.id === property.id)
                  const wsmMatch = hasActiveFilters
                    ? computeExplainableWsmMatch(
                        {
                          ...property,
                          listing_type: property.listing_type as 'sale' | 'rent' | 'lease',
                          amenities: property.amenities || [],
                          status: 'published',
                        },
                        activeMatchPrefs
                      )
                    : null

                  return (
                    <ScrollReveal key={property.id} delayMs={(idx % 6) * 60}>
                      <PropertyCard
                        property={{
                          ...property,
                          is_favorite: isFav,
                        }}
                        isCompared={isCompared}
                        onToggleCompare={toggleCompare}
                        onToggleFavorite={toggleFavorite}
                        matchScore={
                          wsmMatch?.hasMeaningfulPreferences && wsmMatch.isStrictFilterMatch
                            ? wsmMatch.score
                            : null
                        }
                        matchSummary={wsmMatch?.explanation}
                        priority={idx < 3}
                      />
                    </ScrollReveal>
                  )
                })}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-3 pt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="font-bold gap-1"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </Button>
                  <span className="text-xs font-bold text-gray-600">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="font-bold gap-1"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </>
          ) : hasActiveFilters ? (
            <EmptyState
              title={`No ${subCategory || category || 'matching'} properties are currently available`}
              description="No published listings satisfy all your active criteria. Adjust or clear your criteria above to view more properties."
              actionLabel="Clear Search & Filters"
              onAction={resetFilters}
            />
          ) : (
            <div className="bg-white border-2 border-dashed border-gray-200 rounded-3xl p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
                <Building2 className="w-8 h-8" />
              </div>
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="text-lg font-extrabold text-[#0F2D4A]">No Published Property Listings Yet</h3>
                <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                  There are currently no published property listings in the database. Property owners can sign in to create and publish their first real listing.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsWizardActive(true)}
                  className="font-bold gap-1.5"
                >
                  <Sparkles className="w-4 h-4 text-[#10B981]" /> Save Search Requirements
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fetchProperties(true)}
                  className="font-bold gap-1.5"
                >
                  <RotateCcw className="w-4 h-4 text-[#10B981]" /> Refresh Listings
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function ExplorePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        <Suspense
          fallback={
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
              <PropertyCardSkeleton />
            </div>
          }
        >
          <ExploreContent />
        </Suspense>
      </main>

      <Footer />
    </div>
  )
}
