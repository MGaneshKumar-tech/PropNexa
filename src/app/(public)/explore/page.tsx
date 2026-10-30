'use client'

import React, { useState, useMemo, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { 
  Search, 
  Filter, 
  MapPin, 
  Building2, 
  ShieldCheck, 
  Layers, 
  RotateCcw, 
  Sparkles,
  ArrowUpDown,
  FolderOpen
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { PropertyCard, PropertyItem } from '@/components/ui/PropertyCard'
import { CompareModal, PropertyCompareItem } from '@/components/ui/CompareModal'
import { EmptyState } from '@/components/ui/EmptyState'
import { PropertyCardSkeleton } from '@/components/ui/Skeleton'
import { FindIdealPropertyWizard } from '@/components/ui/FindIdealPropertyWizard'
import { createClient } from '@/lib/supabase/client'

// Benchmark demonstration dataset isolated with clear labelling
const DEMO_PROPERTIES: PropertyCompareItem[] = [
  {
    id: 'prop-1',
    title: 'Modern 3BHK Apartment with Sea View',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 45000,
    area_sqft: 1850,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
  {
    id: 'prop-2',
    title: 'Prime Commercial Office Space in Tech Hub',
    category: 'commercial',
    sub_category: 'Office',
    listing_type: 'lease',
    price: 120000,
    area_sqft: 3400,
    bedrooms: 0,
    bathrooms: 2,
    city: 'Bangalore',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
  {
    id: 'prop-3',
    title: 'Gated Villa Plot with Clear Patta Title',
    category: 'land',
    sub_category: 'Plot',
    listing_type: 'sale',
    price: 6500000,
    area_sqft: 2400,
    bedrooms: 0,
    bathrooms: 0,
    city: 'Coimbatore',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
  {
    id: 'prop-4',
    title: 'Luxury 4BHK Independent Villa with Private Garden',
    category: 'residential',
    sub_category: 'House',
    listing_type: 'sale',
    price: 18500000,
    area_sqft: 4200,
    bedrooms: 4,
    bathrooms: 4,
    city: 'Chennai',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
  {
    id: 'prop-5',
    title: 'High-Tech Industrial Warehouse Facility',
    category: 'warehouse',
    sub_category: 'Warehouse',
    listing_type: 'lease',
    price: 250000,
    area_sqft: 12000,
    bedrooms: 0,
    bathrooms: 4,
    city: 'Hosur',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
  {
    id: 'prop-6',
    title: 'Adyar Riverfront 2BHK Furnished Flat',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 32000,
    area_sqft: 1250,
    bedrooms: 2,
    bathrooms: 2,
    city: 'Chennai',
    verification_stage: 'Approved & Listed',
    image_url: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
    is_demo: true,
  },
]

function ExploreContent() {
  const searchParams = useSearchParams()
  const initialCategory = searchParams?.get('category') || ''
  const initialType = searchParams?.get('type') || ''
  const initialQuery = searchParams?.get('q') || ''

  const [keyword, setKeyword] = useState(initialQuery)
  const [category, setCategory] = useState(initialCategory)
  const [listingType, setListingType] = useState(initialType)
  const [city, setCity] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [sourceFilter, setSourceFilter] = useState<'all' | 'live' | 'demo'>('all')
  const [isWizardActive, setIsWizardActive] = useState(searchParams?.get('mode') === 'wizard')
  
  // Interactive Favorites & Compare
  const [favorites, setFavorites] = useState<string[]>([])
  const [compareItems, setCompareItems] = useState<PropertyCompareItem[]>([])
  const [isCompareOpen, setIsCompareOpen] = useState(false)
  const [liveProperties, setLiveProperties] = useState<PropertyCompareItem[]>([])

  useEffect(() => {
    async function loadLiveListingsAndUserData() {
      try {
        const supabase = createClient()
        
        // Fetch published properties with images
        const { data: props } = await supabase
          .from('properties')
          .select('id, title, category, sub_category, listing_type, price, area_sqft, bedrooms, bathrooms, city, verification_stage, status, property_images(image_url, is_primary, display_order)')
          .eq('status', 'published')
          .order('created_at', { ascending: false })

        if (props && props.length > 0) {
          const formatted: PropertyCompareItem[] = props.map((p) => {
            const imgList = (p.property_images as Array<{ image_url: string; is_primary?: boolean; display_order?: number }>) || []
            const primaryImg = imgList.length > 0
              ? (imgList.find((img) => img.is_primary)?.image_url || imgList[0]?.image_url)
              : 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'

            return {
              id: p.id,
              title: p.title,
              category: p.category,
              sub_category: p.sub_category,
              listing_type: p.listing_type,
              price: Number(p.price),
              area_sqft: p.area_sqft,
              bedrooms: p.bedrooms,
              bathrooms: p.bathrooms,
              city: p.city,
              verification_stage: p.verification_stage === 'approved' ? 'Approved & Listed' : 'Evidence Submitted',
              image_url: primaryImg,
              is_demo: false,
            }
          })
          setLiveProperties(formatted)
        }

        // Fetch user favorites
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: saved } = await supabase
            .from('saved_properties')
            .select('property_id')
            .eq('user_id', user.id)

          if (saved && saved.length > 0) {
            setFavorites(saved.map((s) => s.property_id))
          }
        }
      } catch (err) {
        console.error('Failed to load marketplace properties:', err)
      }
    }
    loadLiveListingsAndUserData()
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      if (initialCategory) setCategory(initialCategory)
      if (initialType) setListingType(initialType)
      if (initialQuery) setKeyword(initialQuery)
    }, 0)
    return () => clearTimeout(t)
  }, [initialCategory, initialType, initialQuery])

  const toggleFavorite = async (id: string) => {
    const isFav = favorites.includes(id)
    setFavorites((prev) =>
      isFav ? prev.filter((item) => item !== id) : [...prev, id]
    )

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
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
    setCompareItems((prev) => {
      const exists = prev.some((p) => p.id === item.id)
      if (exists) return prev.filter((p) => p.id !== item.id)
      if (prev.length >= 4) {
        alert('You can compare up to 4 properties side-by-side.')
        return prev
      }
      return [...prev, item]
    })
  }

  const resetFilters = () => {
    setKeyword('')
    setCategory('')
    setListingType('')
    setCity('')
    setSortBy('newest')
    setSourceFilter('all')
  }

  const allAvailableProperties = useMemo(() => {
    if (sourceFilter === 'live') return liveProperties
    if (sourceFilter === 'demo') return DEMO_PROPERTIES
    // Prioritize real live listings first, followed by isolated demo listings
    return [...liveProperties, ...DEMO_PROPERTIES]
  }, [liveProperties, sourceFilter])

  const filteredProperties = useMemo(() => {
    return allAvailableProperties.filter((item) => {
      const matchKeyword =
        !keyword ||
        item.title.toLowerCase().includes(keyword.toLowerCase()) ||
        item.city.toLowerCase().includes(keyword.toLowerCase())
      const matchCategory = !category || category === 'all' || item.category === category
      const matchListingType = !listingType || listingType === 'all' || item.listing_type === listingType
      const matchCity = !city || item.city.toLowerCase() === city.toLowerCase()

      return matchKeyword && matchCategory && matchListingType && matchCity
    }).sort((a, b) => {
      if (sortBy === 'price_low') return a.price - b.price
      if (sortBy === 'price_high') return b.price - a.price
      return 0
    })
  }, [allAvailableProperties, keyword, category, listingType, city, sortBy])

  return (
    <div className="space-y-8">
      {/* Header Title Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-6">
        <div>
          <Badge variant="mint" className="mb-2">Property Directory</Badge>
          <h1 className="text-3xl font-extrabold text-[#0F2D4A]">Explore Property Listings</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Browse owner-submitted residential, commercial, land, and warehouse properties with algorithm matching.
          </p>
        </div>

        {compareItems.length > 0 && (
          <Button
            onClick={() => setIsCompareOpen(true)}
            variant="secondary"
            className="font-bold gap-2 animate-in fade-in"
          >
            <Layers className="w-4 h-4" />
            Compare ({compareItems.length}/4)
          </Button>
        )}
      </div>

      {/* Guided Search / Find My Ideal Property Banner */}
      <div className="bg-gradient-to-r from-[#0F2D4A] to-[#17436b] p-6 rounded-3xl text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-sm">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
            <Sparkles className="w-3.5 h-3.5" /> Reverse Property Search
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">Find My Ideal Property</h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
            Tell us what you're looking for. We'll find properties that match your needs using our Multi-Criteria Decision-Making (WSM) algorithm.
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

      {isWizardActive ? (
        <div className="space-y-6">
          <FindIdealPropertyWizard />
        </div>
      ) : (
        <>
          {/* Filter Controls Panel */}
          <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          
          {/* Search Input */}
          <div className="lg:col-span-2">
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Keyword / Location
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search title, city, locality..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>
          </div>

          {/* Category Select */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            >
              <option value="">All Categories</option>
              <option value="residential">Residential</option>
              <option value="commercial">Commercial</option>
              <option value="land">Plots & Land</option>
              <option value="warehouse">Warehouse</option>
            </select>
          </div>

          {/* Listing Type Select */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Listing Type
            </label>
            <select
              value={listingType}
              onChange={(e) => setListingType(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            >
              <option value="">All Deal Types</option>
              <option value="rent">For Rent</option>
              <option value="lease">Long Lease</option>
              <option value="sale">For Sale</option>
            </select>
          </div>

          {/* Sort Select */}
          <div>
            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
              Sort By
            </label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            >
              <option value="newest">Newest First</option>
              <option value="price_low">Price: Low to High</option>
              <option value="price_high">Price: High to Low</option>
            </select>
          </div>

        </div>

        {/* Result Stats & Source Isolation Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100 text-xs text-gray-500 font-semibold">
          <div className="flex items-center gap-2 flex-wrap">
            <span>Showing {filteredProperties.length} listings</span>
            <div className="flex items-center gap-1 bg-gray-100 p-0.5 rounded-lg text-[11px]">
              <button
                type="button"
                onClick={() => setSourceFilter('all')}
                className={`px-2.5 py-1 rounded-md transition-all font-bold ${
                  sourceFilter === 'all' ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                All Listings ({liveProperties.length + DEMO_PROPERTIES.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('live')}
                className={`px-2.5 py-1 rounded-md transition-all font-bold ${
                  sourceFilter === 'live' ? 'bg-white text-[#10B981] shadow-xs' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Live Verified ({liveProperties.length})
              </button>
              <button
                type="button"
                onClick={() => setSourceFilter('demo')}
                className={`px-2.5 py-1 rounded-md transition-all font-bold ${
                  sourceFilter === 'demo' ? 'bg-white text-amber-700 shadow-xs' : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Benchmark Demos ({DEMO_PROPERTIES.length})
              </button>
            </div>
          </div>

          {(keyword || category || listingType || city || sourceFilter !== 'all') && (
            <button
              onClick={resetFilters}
              className="text-[#10B981] hover:underline flex items-center gap-1 font-bold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset All Filters
            </button>
          )}
        </div>
      </div>

      {/* Property Grid or Empty State */}
      {filteredProperties.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProperties.map((property) => {
            const isFav = favorites.includes(property.id)
            const isCompared = compareItems.some((p) => p.id === property.id)

            return (
              <PropertyCard
                key={property.id}
                property={{
                  ...property,
                  is_favorite: isFav,
                }}
                isCompared={isCompared}
                onToggleCompare={toggleCompare}
                onToggleFavorite={toggleFavorite}
              />
            )
          })}
        </div>
      ) : (
        <EmptyState
          title="No properties match your filter criteria"
          description="Try clearing your search query or selecting a different property category."
          actionLabel="Reset All Filters"
          onAction={resetFilters}
        />
      )}

      {/* Side-by-Side Property Comparison Modal */}
      <CompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        properties={compareItems}
        onRemove={(id) => setCompareItems((prev) => prev.filter((p) => p.id !== id))}
      />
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
        <Suspense fallback={
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <PropertyCardSkeleton />
            <PropertyCardSkeleton />
            <PropertyCardSkeleton />
          </div>
        }>
          <ExploreContent />
        </Suspense>
      </main>

      <Footer />
    </div>
  )
}
