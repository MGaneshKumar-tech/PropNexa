'use client'

import React, { useState, useEffect, useRef, Suspense } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Heart,
  FileCheck,
  MessageSquare,
  ArrowRight,
  ShieldCheck,
  Building2,
  Eye,
  Settings,
  Scale,
  DollarSign,
  CalendarCheck,
  Plus,
  AlertCircle,
  Clock,
  CheckCircle2,
  X,
  Trash2,
  Sparkles,
  LogOut,
  Loader2,
  Layers,
  ChevronLeft,
  ChevronRight,
  Bell,
  Bookmark,
  Pencil,
  ExternalLink,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { PropertyCard } from '@/components/ui/PropertyCard'
import type { PropertyCompareItem } from '@/components/ui/CompareModal'
import { PropertyCardSkeleton } from '@/components/ui/Skeleton'
import { SharePropertyControl } from '@/components/ui/SharePropertyControl'
import { SmartSearchInput } from '@/components/ui/SmartSearchInput'
import { useCompare } from '@/components/providers/CompareProvider'
import { createClient } from '@/lib/supabase/client'
import { isVideoUrl } from '@/lib/supabase/storage'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'
import { getCategoryForSubCategory } from '@/lib/search/nlRequirementExtractor'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'
import {
  computeExplainableWsmMatch,
  hasMeaningfulMatchPreferences,
  normalizePreferencesFromQueryAndFilters,
} from '@/lib/algorithms/explainableMatch'

const FindIdealPropertyWizard = dynamic(
  () => import('@/components/ui/FindIdealPropertyWizard').then((m) => m.FindIdealPropertyWizard),
  { ssr: false, loading: () => <div className="p-8 text-center text-sm text-gray-500">Loading matching wizard...</div> }
)

export interface CustomerRequirementItem {
  id: string
  title: string
  transaction_type: string
  category: string
  city: string
  locality?: string
  max_budget: number
  flexible_budget: boolean
  bedrooms: number
  amenities: string[]
  is_active: boolean
}

type CustomerTab =
  | 'discover'
  | 'wizard'
  | 'recommendations'
  | 'alerts'
  | 'requirements'
  | 'favorites'
  | 'offers'
  | 'visits'
  | 'inquiries'
const VALID_CUSTOMER_TABS: CustomerTab[] = [
  'discover',
  'wizard',
  'recommendations',
  'alerts',
  'requirements',
  'favorites',
  'offers',
  'visits',
  'inquiries',
]

function CustomerDashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabQuery = searchParams?.get('tab') as CustomerTab | null
  const portalSession = usePortalSession()
  const hasServerCustomerSession = portalSession?.role === 'customer' && Boolean(portalSession.userId)

  const [activeTab, setActiveTab] = useState<CustomerTab>(
    tabQuery && VALID_CUSTOMER_TABS.includes(tabQuery) ? tabQuery : 'discover'
  )
  const [userName, setUserName] = useState(
    hasServerCustomerSession && portalSession?.fullName ? portalSession.fullName : 'Customer'
  )
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    hasServerCustomerSession ? portalSession!.userId : null
  )
  const [isInitializing, setIsInitializing] = useState(!hasServerCustomerSession)
  const [initError, setInitError] = useState<string | null>(null)
  const loadedRecReqIdRef = useRef<string | null>(null)

  // Published Properties Discovery State (consistent with /explore)
  const [discoverListings, setDiscoverListings] = useState<PropertyCompareItem[]>([])
  const [discoverTotalCount, setDiscoverTotalCount] = useState(0)
  const [discoverPage, setDiscoverPage] = useState(1)
  const [discoverTotalPages, setDiscoverTotalPages] = useState(1)
  const [discoverLimit, setDiscoverLimit] = useState(12)
  const [discoverSearch, setDiscoverSearch] = useState('')
  const [discoverCategory, setDiscoverCategory] = useState('')
  const [discoverSubCategory, setDiscoverSubCategory] = useState('')
  const [discoverType, setDiscoverType] = useState('')
  const [discoverCity, setDiscoverCity] = useState('')
  const [discoverMaxBudget, setDiscoverMaxBudget] = useState('')
  const [discoverSort, setDiscoverSort] = useState('newest')
  const [isLoadingDiscover, setIsLoadingDiscover] = useState(true)
  const [discoverError, setDiscoverError] = useState<string | null>(null)
  const hasLoadedDiscoverRef = useRef(false)
  const compareCtx = useCompare()
  const compareItems = compareCtx?.compareItems ?? []
  const toggleCompare = compareCtx?.toggleCompare ?? (() => {})
  const openCompareModal = compareCtx?.openCompareModal ?? (() => {})
  const setGlobalComparePrefs = compareCtx?.setActivePreferences ?? (() => {})

  // Recently Viewed & Saved Search / Property Alerts State
  const [recentlyViewed, setRecentlyViewed] = useState<Array<PropertyCompareItem & { viewed_at?: string }>>([])
  const [isLoadingRecent, setIsLoadingRecent] = useState(false)
  const [savedSearches, setSavedSearches] = useState<
    Array<{
      id: string
      name: string
      criteria: Record<string, unknown>
      notify_on_match: boolean
      created_at: string
      updated_at?: string
    }>
  >([])
  const [propertyAlerts, setPropertyAlerts] = useState<
    Array<{
      id: string
      title: string
      message: string
      link: string | null
      is_read: boolean
      created_at: string
    }>
  >([])
  const [isLoadingSavedSearches, setIsLoadingSavedSearches] = useState(false)
  const [saveSearchName, setSaveSearchName] = useState('')
  const [showSaveSearchPrompt, setShowSaveSearchPrompt] = useState(false)
  const [isSavingSearch, setIsSavingSearch] = useState(false)
  const [editingSavedSearchId, setEditingSavedSearchId] = useState<string | null>(null)
  const [editingSearchName, setEditingSearchName] = useState('')
  const [editingSearchCity, setEditingSearchCity] = useState('')
  const [editingSearchMaxPrice, setEditingSearchMaxPrice] = useState('')

  // Sync URL query param <-> active tab for header links and browser back/forward
  useEffect(() => {
    if (tabQuery && VALID_CUSTOMER_TABS.includes(tabQuery)) {
      setActiveTab(tabQuery)
    } else if (!tabQuery) {
      setActiveTab('discover')
    }
  }, [tabQuery])

  const switchTab = (nextTab: CustomerTab) => {
    setActiveTab(nextTab)
    router.push(`/customer?tab=${nextTab}`, { scroll: false })
  }

  // Requirements State
  const [requirements, setRequirements] = useState<CustomerRequirementItem[]>([])
  const [selectedReqForRecs, setSelectedReqForRecs] = useState<string>('')
  const [isRequirementModalOpen, setIsRequirementModalOpen] = useState(false)
  const [newReqTitle, setNewReqTitle] = useState('')
  const [newReqListingType, setNewReqListingType] = useState('rent')
  const [newReqCategory, setNewReqCategory] = useState('residential')
  const [newReqCity, setNewReqCity] = useState('Chennai')
  const [newReqLocality, setNewReqLocality] = useState('')
  const [newReqMaxBudget, setNewReqMaxBudget] = useState('35000')
  const [newReqFlexible, setNewReqFlexible] = useState(false)
  const [newReqBedrooms, setNewReqBedrooms] = useState('2')
  const [isSubmittingReq, setIsSubmittingReq] = useState(false)

  // MCDM Recommendations State
  const [recommendations, setRecommendations] = useState<any[]>([])
  const [isLoadingRecs, setIsLoadingRecs] = useState(false)

  // Favorites State
  const [favorites, setFavorites] = useState<any[]>([])

  // Offers State
  const [offersList, setOffersList] = useState<any[]>([])
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Visits State
  const [visitsList, setVisitsList] = useState<any[]>([])

  // Inquiries State
  const [inquiriesList, setInquiriesList] = useState<any[]>([])

  const loadAllCustomerData = async () => {
    if (!hasServerCustomerSession) {
      setIsInitializing(true)
    }
    setInitError(null)
    try {
      const supabase = createClient()
      let resolvedUserId = hasServerCustomerSession ? portalSession!.userId : null

      if (!resolvedUserId) {
        const {
          data: { user },
          error: authErr,
        } = await supabase.auth.getUser()

        if (authErr || !user) {
          router.replace('/login?portal=customer&redirect=/customer')
          return
        }

        const profile = await fetchOwnProfile(supabase, user.id)
        if (!profile) {
          setInitError('Unable to verify your customer profile. Please refresh or sign in again.')
          return
        }

        if (profile.role === 'owner') {
          router.replace('/owner')
          return
        }
        if (profile.role === 'admin') {
          router.replace('/admin')
          return
        }

        resolvedUserId = user.id
        setCurrentUserId(user.id)
        if (profile.full_name) {
          setUserName(profile.full_name)
        }
      }

      const [inquiriesRes] = await Promise.all([
        supabase
          .from('inquiries')
          .select('*, properties(title, city, price)')
          .eq('sender_id', resolvedUserId)
          .order('created_at', { ascending: false }),
        fetchRequirements(),
        fetchFavorites(resolvedUserId),
        fetchOffers(),
        fetchVisits(),
        fetchRecentlyViewed(),
        fetchSavedSearches(),
      ])

      if (inquiriesRes.data) setInquiriesList(inquiriesRes.data)
    } catch (err: unknown) {
      setInitError(err instanceof Error ? err.message : 'Failed to load customer dashboard data.')
    } finally {
      setIsInitializing(false)
    }
  }

  useEffect(() => {
    loadAllCustomerData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Defer MCDM recommendations call until the Recommendations tab is active
  useEffect(() => {
    if (activeTab !== 'recommendations' || !selectedReqForRecs) return
    if (loadedRecReqIdRef.current === selectedReqForRecs) return
    const matchedReq = requirements.find((r) => r.id === selectedReqForRecs)
    if (matchedReq) {
      loadedRecReqIdRef.current = matchedReq.id
      fetchRecommendationsForRequirement(matchedReq)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, selectedReqForRecs, requirements])

  const fetchDiscoverProperties = async () => {
    setIsLoadingDiscover(true)
    setDiscoverError(null)
    try {
      const params = new URLSearchParams()
      if (discoverSearch.trim()) params.set('q', discoverSearch.trim())
      if (discoverCategory) params.set('category', discoverCategory)
      if (discoverSubCategory) params.set('sub_category', discoverSubCategory)
      if (discoverType) params.set('listing_type', discoverType)
      if (discoverCity.trim()) params.set('city', discoverCity.trim())
      if (discoverMaxBudget.trim()) {
        const maxVal = Number(discoverMaxBudget)
        if (!Number.isNaN(maxVal) && maxVal > 0) params.set('max_price', String(maxVal))
      }
      params.set('sort_by', discoverSort)
      params.set('page', String(discoverPage))
      params.set('limit', String(discoverLimit))

      const normalizedPrefs = normalizePreferencesFromQueryAndFilters({
        q: discoverSearch.trim() || undefined,
        category: discoverCategory || undefined,
        sub_category: discoverSubCategory || undefined,
        listing_type: discoverType || undefined,
        city: discoverCity.trim() || undefined,
        max_price: discoverMaxBudget ? Number(discoverMaxBudget) || undefined : undefined,
      })
      setGlobalComparePrefs(hasMeaningfulMatchPreferences(normalizedPrefs) ? normalizedPrefs : null)

      const res = await fetch(`/api/properties?${params.toString()}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        setDiscoverError(errData.error || 'Failed to load published properties.')
        return
      }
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
        furnishing: p.furnishing || null,
        parking: p.parking || null,
        city: p.city,
        locality: p.locality || '',
        state: p.state || '',
        amenities: Array.isArray(p.amenities) ? p.amenities : [],
        verification_stage: p.verification_stage,
        image_url: p.image_url || '',
        is_demo: Boolean(p.is_demo),
      }))
      setDiscoverListings(mapped)
      setDiscoverTotalCount(data.totalCount || 0)
      setDiscoverTotalPages(Math.max(1, data.totalPages || 1))
    } catch {
      setDiscoverError('Unable to reach property catalog.')
    } finally {
      setIsLoadingDiscover(false)
    }
  }

  useEffect(() => {
    if (!hasLoadedDiscoverRef.current) {
      hasLoadedDiscoverRef.current = true
      fetchDiscoverProperties()
      return
    }
    const timer = setTimeout(() => {
      fetchDiscoverProperties()
    }, 200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discoverSearch, discoverCategory, discoverSubCategory, discoverType, discoverCity, discoverMaxBudget, discoverSort, discoverPage, discoverLimit])

  const fetchRecentlyViewed = async () => {
    setIsLoadingRecent(true)
    try {
      const res = await fetch('/api/recently-viewed')
      if (res.ok) {
        const data = await res.json()
        setRecentlyViewed(Array.isArray(data.items) ? data.items : [])
      }
    } catch {
      // Ignore transient history read error
    } finally {
      setIsLoadingRecent(false)
    }
  }

  const handleRemoveRecentView = async (propertyId: string) => {
    const prev = recentlyViewed
    setRecentlyViewed((list) => list.filter((item) => item.id !== propertyId))
    try {
      const res = await fetch(`/api/recently-viewed?property_id=${encodeURIComponent(propertyId)}`, {
        method: 'DELETE',
      })
      if (!res.ok) setRecentlyViewed(prev)
    } catch {
      setRecentlyViewed(prev)
    }
  }

  const handleClearRecentViews = async () => {
    const prev = recentlyViewed
    setRecentlyViewed([])
    try {
      const res = await fetch('/api/recently-viewed?all=true', { method: 'DELETE' })
      if (!res.ok) {
        setRecentlyViewed(prev)
      } else {
        setActionFeedback({ type: 'success', message: 'Recently viewed history cleared.' })
      }
    } catch {
      setRecentlyViewed(prev)
    }
  }

  const fetchSavedSearches = async () => {
    setIsLoadingSavedSearches(true)
    try {
      const res = await fetch('/api/saved-searches')
      if (res.ok) {
        const data = await res.json()
        setSavedSearches(Array.isArray(data.savedSearches) ? data.savedSearches : [])
        setPropertyAlerts(Array.isArray(data.alerts) ? data.alerts : [])
      }
    } catch {
      // Ignore transient load error
    } finally {
      setIsLoadingSavedSearches(false)
    }
  }

  const handleSaveDiscoverSearch = async () => {
    const trimmedCity = discoverCity.trim()
    const maxVal = discoverMaxBudget ? Number(discoverMaxBudget) : undefined
    const autoNameParts = [
      discoverSubCategory || (discoverCategory ? discoverCategory.toUpperCase() : ''),
      discoverType ? `for ${discoverType}` : '',
      trimmedCity ? `in ${trimmedCity}` : '',
      maxVal && !Number.isNaN(maxVal) ? `under ₹${maxVal.toLocaleString('en-IN')}` : '',
    ].filter(Boolean)
    const finalName =
      saveSearchName.trim() ||
      (autoNameParts.length > 0 ? autoNameParts.join(' ') : discoverSearch.trim() || 'My Custom Search')

    setIsSavingSearch(true)
    try {
      const res = await fetch('/api/saved-searches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: finalName,
          notify_on_match: true,
          criteria: {
            q: discoverSearch.trim() || undefined,
            category: discoverCategory || undefined,
            sub_category: discoverSubCategory || undefined,
            listing_type: discoverType || undefined,
            city: trimmedCity || undefined,
            max_price: maxVal && !Number.isNaN(maxVal) ? maxVal : undefined,
          },
        }),
      })
      const data = await res.json()
      if (res.ok) {
        setShowSaveSearchPrompt(false)
        setSaveSearchName('')
        setActionFeedback({
          type: 'success',
          message: `Saved search "${finalName}"! You will receive in-app alerts when matching properties are published.`,
        })
        fetchSavedSearches()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Could not save search.' })
      }
    } catch {
      setActionFeedback({ type: 'error', message: 'Network error while saving search.' })
    } finally {
      setIsSavingSearch(false)
    }
  }

  const handleToggleSavedSearchNotify = async (item: {
    id: string
    notify_on_match: boolean
  }) => {
    try {
      const res = await fetch('/api/saved-searches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, notify_on_match: !item.notify_on_match }),
      })
      if (res.ok) {
        fetchSavedSearches()
      }
    } catch {
      setActionFeedback({ type: 'error', message: 'Unable to update alert preference.' })
    }
  }

  const handleSaveEditedSearch = async (item: {
    id: string
    criteria: Record<string, unknown>
  }) => {
    try {
      const parsedMax = editingSearchMaxPrice ? Number(editingSearchMaxPrice) : undefined
      const updatedCriteria: Record<string, unknown> = {
        ...item.criteria,
        city: editingSearchCity.trim() || undefined,
        max_price: parsedMax && !Number.isNaN(parsedMax) && parsedMax > 0 ? parsedMax : undefined,
      }
      const res = await fetch('/api/saved-searches', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          name: editingSearchName.trim() || 'Saved Search',
          criteria: updatedCriteria,
        }),
      })
      if (res.ok) {
        setEditingSavedSearchId(null)
        setActionFeedback({ type: 'success', message: 'Saved search updated.' })
        fetchSavedSearches()
      } else {
        const err = await res.json().catch(() => ({}))
        setActionFeedback({ type: 'error', message: err.error || 'Unable to update saved search.' })
      }
    } catch {
      setActionFeedback({ type: 'error', message: 'Network error updating saved search.' })
    }
  }

  const handleDeleteSavedSearch = async (id: string) => {
    const prev = savedSearches
    setSavedSearches((list) => list.filter((s) => s.id !== id))
    try {
      const res = await fetch(`/api/saved-searches?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        setSavedSearches(prev)
        setActionFeedback({ type: 'error', message: 'Failed to delete saved search.' })
      } else {
        setActionFeedback({ type: 'success', message: 'Saved search deleted.' })
      }
    } catch {
      setSavedSearches(prev)
      setActionFeedback({ type: 'error', message: 'Network error deleting saved search.' })
    }
  }

  const handleMarkAlertRead = async (alertId: string) => {
    if (!currentUserId) return
    setPropertyAlerts((list) => list.map((a) => (a.id === alertId ? { ...a, is_read: true } : a)))
    try {
      const supabase = createClient()
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', alertId)
        .eq('user_id', currentUserId)
    } catch {
      // Non-critical UI update
    }
  }

  const handleToggleDiscoverFavorite = async (propertyId: string) => {
    if (!currentUserId) return
    const existingFav = favorites.find((f) => f.propertyId === propertyId)
    const supabase = createClient()
    if (existingFav) {
      const prev = favorites
      setFavorites((list) => list.filter((f) => f.propertyId !== propertyId))
      const { error } = await supabase.from('saved_properties').delete().eq('id', existingFav.id)
      if (error) setFavorites(prev)
    } else {
      const { data, error } = await supabase
        .from('saved_properties')
        .insert({ user_id: currentUserId, property_id: propertyId })
        .select('id')
        .single()
      if (!error && data) {
        fetchFavorites(currentUserId)
      }
    }
  }

  const fetchRequirements = async () => {
    try {
      const res = await fetch('/api/requirements')
      if (res.status === 401) {
        router.replace('/login?portal=customer&redirect=/customer&error=session_expired')
        return
      }
      if (res.ok) {
        const data = await res.json()
        const reqs = data.requirements || []
        setRequirements(reqs)

        if (reqs.length > 0 && !selectedReqForRecs) {
          setSelectedReqForRecs(reqs[0].id)
        }
      }
    } catch (err) {
      console.error('Failed to load requirements:', err)
    }
  }

  const fetchFavorites = async (userId: string) => {
    try {
      const supabase = createClient()
      const { data: savedProps } = await supabase
        .from('saved_properties')
        .select('id, property_id, properties(*, property_images(image_url, is_primary))')
        .eq('user_id', userId)

      if (savedProps) {
        const mappedFavs = savedProps.map((s: any) => {
          const prop = s.properties
          const photoImgs = (prop?.property_images || []).filter(
            (i: any) => i?.image_url && !isVideoUrl(i.image_url)
          )
          const img =
            photoImgs.find((i: any) => i.is_primary)?.image_url ||
            photoImgs[0]?.image_url ||
            ''
          return {
            id: s.id,
            propertyId: s.property_id,
            title: prop?.title || 'Saved Property',
            city: prop?.city || '',
            price: `₹ ${Number(prop?.price || 0).toLocaleString('en-IN')}`,
            imageUrl: img,
          }
        })
        setFavorites(mappedFavs)
      }
    } catch (err) {
      console.error('Failed to load favorites:', err)
    }
  }

  const fetchOffers = async () => {
    try {
      const res = await fetch('/api/offers')
      if (res.ok) {
        const data = await res.json()
        setOffersList(data.offers || [])
      }
    } catch (err) {
      console.error('Failed to load offers:', err)
    }
  }

  const fetchVisits = async () => {
    try {
      const res = await fetch('/api/visits')
      if (res.ok) {
        const data = await res.json()
        setVisitsList(data.bookings || [])
      }
    } catch (err) {
      console.error('Failed to load visits:', err)
    }
  }

  const fetchRecommendationsForRequirement = async (req: CustomerRequirementItem) => {
    setIsLoadingRecs(true)
    try {
      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: req.title,
          transaction_type: req.transaction_type,
          category: req.category,
          city: req.city,
          locality: req.locality || '',
          max_budget: req.max_budget,
          flexible_budget: req.flexible_budget,
          bedrooms: req.bedrooms,
          amenities: req.amenities || [],
        }),
      })

      if (res.ok) {
        const data = await res.json()
        setRecommendations(data.recommendations || [])
      }
    } catch (err) {
      console.error('Failed to compute recommendations:', err)
    } finally {
      setIsLoadingRecs(false)
    }
  }

  // Create Requirement Handler
  const handleCreateRequirement = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmittingReq(true)
    try {
      const res = await fetch('/api/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newReqTitle || `${newReqCity} ${newReqListingType.toUpperCase()} Requirement`,
          transaction_type: newReqListingType,
          category: newReqCategory,
          city: newReqCity,
          locality: newReqLocality,
          max_budget: parseFloat(newReqMaxBudget),
          flexible_budget: newReqFlexible,
          bedrooms: parseInt(newReqBedrooms, 10),
          amenities: ['Gym', 'Power Backup'],
          is_active: true,
        }),
      })

      if (res.ok) {
        setIsRequirementModalOpen(false)
        setNewReqTitle('')
        setActionFeedback({ type: 'success', message: 'Requirement profile saved and recommendations updated.' })
        fetchRequirements()
      } else {
        const errData = await res.json().catch(() => ({}))
        setActionFeedback({ type: 'error', message: errData.error || 'Failed to save requirement.' })
      }
    } catch (err) {
      console.error('Failed to submit requirement:', err)
      setActionFeedback({ type: 'error', message: 'Network error submitting requirement.' })
    } finally {
      setIsSubmittingReq(false)
    }
  }

  // Delete Requirement (optimistic removal with rollback on failure)
  const handleDeleteRequirement = async (id: string) => {
    const prevRequirements = requirements
    const prevRecommendations = recommendations
    setRequirements((prev) => prev.filter((r) => r.id !== id))
    if (selectedReqForRecs === id) {
      loadedRecReqIdRef.current = null
      setRecommendations([])
    }
    try {
      const res = await fetch(`/api/requirements?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        setActionFeedback({ type: 'success', message: 'Requirement deleted.' })
      } else {
        setRequirements(prevRequirements)
        setRecommendations(prevRecommendations)
        const errData = await res.json().catch(() => ({}))
        setActionFeedback({ type: 'error', message: errData.error || 'Failed to delete requirement.' })
      }
    } catch (err) {
      setRequirements(prevRequirements)
      setRecommendations(prevRecommendations)
      console.error('Failed to delete requirement:', err)
      setActionFeedback({ type: 'error', message: 'Network error deleting requirement.' })
    }
  }

  // Remove Favorite (optimistic removal with rollback on failure)
  const handleRemoveFavorite = async (favId: string) => {
    const prevFavorites = favorites
    setFavorites((prev) => prev.filter((f) => f.id !== favId))
    try {
      const supabase = createClient()
      const { error } = await supabase.from('saved_properties').delete().eq('id', favId)
      if (error) throw error
      setActionFeedback({ type: 'success', message: 'Property removed from saved list.' })
    } catch (err: unknown) {
      setFavorites(prevFavorites)
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to remove saved property.',
      })
    }
  }

  // Cancel Visit
  const handleCancelVisit = async (bookingId: string) => {
    try {
      const res = await fetch('/api/visits', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: bookingId, status: 'cancelled' }),
      })
      if (res.ok) {
        setActionFeedback({ type: 'success', message: 'Visit booking cancelled.' })
        fetchVisits()
      } else {
        const errData = await res.json().catch(() => ({}))
        setActionFeedback({ type: 'error', message: errData.error || 'Unable to cancel visit booking.' })
      }
    } catch (err) {
      console.error('Failed to cancel visit:', err)
      setActionFeedback({ type: 'error', message: 'Network error cancelling visit.' })
    }
  }

  const handleCustomerLogout = async () => {
    const supabase = createClient()
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST' }),
      supabase.auth.signOut({ scope: 'local' }),
    ])
    router.replace('/login?portal=customer')
  }

  // Offer Actions (Withdraw, Accept Counteroffer, Reject Counteroffer, Toggle Consent)
  const handleCustomerOfferAction = async (
    offerId: string,
    action: 'withdraw' | 'accept' | 'reject' | 'update_consent',
    consentValue?: boolean
  ) => {
    setActionFeedback(null)
    try {
      const payload: Record<string, unknown> = { offer_id: offerId, action }
      if (action === 'update_consent') {
        payload.is_anonymous_consented = Boolean(consentValue)
      }
      const res = await fetch('/api/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (res.ok) {
        setActionFeedback({
          type: 'success',
          message:
            action === 'update_consent'
              ? `Public transparency consent ${consentValue ? 'enabled' : 'withdrawn'}.`
              : `Offer updated (${action}).`,
        })
        fetchOffers()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Failed to update offer.' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', message: 'Failed to process offer update.' })
      console.error('Failed to process customer offer action:', err)
    }
  }

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
          <div className="h-36 rounded-3xl bg-slate-200/70 animate-pulse" />
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
            <span>Loading Customer Portal...</span>
          </div>
          <div className="h-72 rounded-2xl bg-slate-200/60 animate-pulse" />
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        
        {/* Welcome Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Customer Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome back, {userName}</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Discover verified listings, run multi-criteria recommendations, and manage saved homes, offers, inquiries, and visits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/explore"
              className={buttonVariants({ variant: 'secondary', className: 'font-bold gap-1.5 shadow-md' })}
            >
              <Building2 className="w-4 h-4" /> Explore Properties
            </Link>
            <Button
              onClick={() => setIsRequirementModalOpen(true)}
              variant="primary"
              className="font-bold gap-1.5 shadow-md"
            >
              <Plus className="w-4 h-4" /> Add Requirement
            </Button>
            <Link
              href="/settings"
              className={buttonVariants({
                variant: 'outline',
                className: 'font-bold border-slate-600 text-white bg-transparent hover:bg-slate-800 gap-1.5',
              })}
            >
              <Settings className="w-4 h-4" /> My Profile
            </Link>
            <Button
              type="button"
              variant="outline"
              onClick={handleCustomerLogout}
              className="font-bold border-rose-400/50 text-rose-200 hover:bg-rose-950/60 gap-1.5"
            >
              <LogOut className="w-4 h-4" /> Logout
            </Button>
          </div>
        </div>

        {initError && (
          <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-bold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{initError}</span>
            </div>
            <Button variant="outline" size="sm" onClick={loadAllCustomerData} className="font-bold bg-white">
              Retry
            </Button>
          </div>
        )}

        {actionFeedback && (
          <div
            className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between ${
              actionFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span>{actionFeedback.message}</span>
            <button onClick={() => setActionFeedback(null)} className="text-gray-500 hover:text-gray-800 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Tab Switcher */}
        <div className="flex border-b border-gray-200 gap-2 sm:gap-5 text-xs font-bold overflow-x-auto pb-1">
          <button
            onClick={() => switchTab('discover')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'discover'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Building2 className="w-4 h-4 text-[#10B981]" /> Discover Properties ({discoverTotalCount})
          </button>

          <button
            onClick={() => switchTab('wizard')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'wizard'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#10B981]" /> Find My Ideal Property
          </button>

          <button
            onClick={() => switchTab('recommendations')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'recommendations'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Scale className="w-4 h-4" /> Recommended Properties ({recommendations.length})
          </button>

          <button
            onClick={() => switchTab('alerts')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'alerts'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Bell className="w-4 h-4 text-[#10B981]" /> Saved Searches &amp; Alerts (
            {savedSearches.length})
            {propertyAlerts.some((a) => !a.is_read) && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#10B981] text-white">
                {propertyAlerts.filter((a) => !a.is_read).length}
              </span>
            )}
          </button>

          <button
            onClick={() => switchTab('requirements')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'requirements'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <FileCheck className="w-4 h-4" /> My Requirements ({requirements.length})
          </button>

          <button
            onClick={() => switchTab('favorites')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'favorites'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Heart className="w-4 h-4" /> Saved Properties ({favorites.length})
          </button>

          <button
            onClick={() => switchTab('offers')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'offers'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <DollarSign className="w-4 h-4" /> My Offers ({offersList.length})
          </button>

          <button
            onClick={() => switchTab('visits')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'visits'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <CalendarCheck className="w-4 h-4" /> My Visits ({visitsList.length})
          </button>

          <button
            onClick={() => switchTab('inquiries')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'inquiries'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> My Inquiries ({inquiriesList.length})
          </button>
        </div>

        {/* TAB: DISCOVER ALL PUBLISHED PROPERTIES */}
        {activeTab === 'discover' && (
          <div className="space-y-6">
            <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                <div className="sm:col-span-2 lg:col-span-2">
                  <SmartSearchInput
                    value={discoverSearch}
                    onChange={(val) => {
                      setDiscoverSearch(val)
                      setDiscoverPage(1)
                    }}
                    onSelectSuggestion={(s) => {
                      if (s.params.category) setDiscoverCategory(s.params.category)
                      if (s.params.sub_category) setDiscoverSubCategory(s.params.sub_category)
                      if (s.params.listing_type) setDiscoverType(s.params.listing_type)
                      if (s.params.city) setDiscoverCity(s.params.city)
                      if (s.params.q && !s.params.sub_category && !s.params.city) {
                        setDiscoverSearch(s.params.q)
                      } else {
                        setDiscoverSearch('')
                      }
                      setDiscoverPage(1)
                    }}
                    placeholder="e.g. Madurai land, Chennai house, villa, Anna Nagar..."
                    inputClassName="py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                  />
                </div>
                <select
                  value={discoverCategory}
                  onChange={(e) => {
                    setDiscoverCategory(e.target.value)
                    setDiscoverSubCategory('')
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                >
                  <option value="">All Categories</option>
                  <option value="residential">Residential</option>
                  <option value="commercial">Commercial</option>
                  <option value="land">Plots &amp; Land</option>
                  <option value="other">Other</option>
                </select>
                <select
                  value={discoverSubCategory}
                  onChange={(e) => {
                    const nextSub = e.target.value
                    setDiscoverSubCategory(nextSub)
                    const mappedCat = getCategoryForSubCategory(nextSub)
                    if (mappedCat) setDiscoverCategory(mappedCat)
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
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
                <select
                  value={discoverType}
                  onChange={(e) => {
                    setDiscoverType(e.target.value)
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                >
                  <option value="">All Deal Types</option>
                  <option value="sale">For Sale</option>
                  <option value="rent">For Rent</option>
                  <option value="lease">Long Lease</option>
                </select>
                <select
                  value={discoverSort}
                  onChange={(e) => {
                    setDiscoverSort(e.target.value)
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                >
                  <option value="newest">Newest First</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  type="text"
                  placeholder="Filter by city (e.g. Madurai, Chennai, Ooty)..."
                  value={discoverCity}
                  onChange={(e) => {
                    setDiscoverCity(e.target.value)
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Max budget in ₹ (e.g. 2000000)..."
                  value={discoverMaxBudget}
                  onChange={(e) => {
                    setDiscoverMaxBudget(e.target.value)
                    setDiscoverPage(1)
                  }}
                  className="px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl font-medium"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs text-gray-500 font-semibold">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    {isLoadingDiscover
                      ? 'Loading published properties...'
                      : `Showing ${discoverListings.length} of ${discoverTotalCount} published properties`}
                  </span>
                  {(discoverSearch ||
                    discoverCategory ||
                    discoverSubCategory ||
                    discoverType ||
                    discoverCity ||
                    discoverMaxBudget) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setDiscoverSearch('')
                          setDiscoverCategory('')
                          setDiscoverSubCategory('')
                          setDiscoverType('')
                          setDiscoverCity('')
                          setDiscoverMaxBudget('')
                          setDiscoverSort('newest')
                          setDiscoverPage(1)
                        }}
                        className="text-[#10B981] hover:underline font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <X className="w-3.5 h-3.5" /> Clear Filters
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSaveSearchPrompt((v) => !v)}
                        className="text-[#0F2D4A] hover:text-[#10B981] font-bold cursor-pointer inline-flex items-center gap-1 ml-2"
                      >
                        <Bookmark className="w-3.5 h-3.5 text-[#10B981]" /> Save Search &amp; Get Alerts
                      </button>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {compareItems.length > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={openCompareModal}
                      className="font-bold gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5" /> Compare ({compareItems.length}/4)
                    </Button>
                  )}
                  <select
                    value={discoverLimit}
                    onChange={(e) => {
                      setDiscoverLimit(parseInt(e.target.value, 10))
                      setDiscoverPage(1)
                    }}
                    className="px-2 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs"
                  >
                    <option value={12}>12 / page</option>
                    <option value={24}>24 / page</option>
                    <option value={48}>48 / page</option>
                  </select>
                </div>
              </div>

              {showSaveSearchPrompt && (
                <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    placeholder="Name this saved search (optional)..."
                    value={saveSearchName}
                    onChange={(e) => setSaveSearchName(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-gray-200 rounded-xl"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={isSavingSearch}
                    onClick={handleSaveDiscoverSearch}
                    className="font-bold text-xs"
                  >
                    {isSavingSearch ? 'Saving...' : 'Confirm & Enable Alerts'}
                  </Button>
                </div>
              )}
            </div>

            {!isLoadingRecent && recentlyViewed.length > 0 && (
              <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#10B981]" />
                    <h2 className="text-sm font-black text-[#0F2D4A]">Recently Viewed Properties</h2>
                    <span className="text-[11px] text-gray-500 font-semibold">
                      ({recentlyViewed.length})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearRecentViews}
                    className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear History
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {recentlyViewed.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl border border-gray-100 bg-slate-50/70 hover:border-[#10B981]/40 transition-colors"
                    >
                      <Link href={`/property/${item.id}`} className="w-14 h-14 rounded-lg overflow-hidden shrink-0 bg-gray-100">
                        <img
                          src={item.image_url || getCategoryFallbackImage(item.category, item.sub_category)}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/property/${item.id}`}
                          className="text-xs font-bold text-[#0F2D4A] hover:text-[#10B981] line-clamp-1 block"
                        >
                          {item.title}
                        </Link>
                        <div className="text-[11px] text-gray-500 truncate">
                          {item.city} • {item.listing_type}
                        </div>
                        <div className="text-xs font-black text-[#0F2D4A]">
                          ₹{Number(item.price).toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRecentView(item.id)}
                        title="Remove from recently viewed"
                        aria-label={`Remove ${item.title} from recently viewed`}
                        className="p-1 text-gray-400 hover:text-rose-600 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {discoverError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-bold text-rose-800 flex items-center justify-between">
                <span>{discoverError}</span>
                <Button variant="outline" size="sm" onClick={fetchDiscoverProperties} className="bg-white font-bold">
                  Retry
                </Button>
              </div>
            )}

            {isLoadingDiscover ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <PropertyCardSkeleton />
                <PropertyCardSkeleton />
                <PropertyCardSkeleton />
              </div>
            ) : discoverListings.length > 0 ? (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {discoverListings.map((prop, idx) => {
                    const isFav = favorites.some((f) => f.propertyId === prop.id)
                    const isCompared = compareItems.some((c) => c.id === prop.id)
                    const normalizedPrefs = normalizePreferencesFromQueryAndFilters({
                      q: discoverSearch.trim() || undefined,
                      category: discoverCategory || undefined,
                      sub_category: discoverSubCategory || undefined,
                      listing_type: discoverType || undefined,
                      city: discoverCity.trim() || undefined,
                      max_price: discoverMaxBudget ? Number(discoverMaxBudget) || undefined : undefined,
                    })
                    const showMatchBadge = hasMeaningfulMatchPreferences(normalizedPrefs)
                    const matchEval = showMatchBadge
                      ? computeExplainableWsmMatch(
                          {
                            id: prop.id,
                            title: prop.title,
                            status: 'published',
                            listing_type: (prop.listing_type || 'sale') as 'sale' | 'rent' | 'lease',
                            category: (prop.category || 'residential') as 'residential' | 'commercial' | 'land' | 'other',
                            sub_category: prop.sub_category,
                            city: prop.city,
                            locality: prop.locality || '',
                            price: prop.price,
                            bedrooms: prop.bedrooms ?? 0,
                            amenities: prop.amenities || [],
                          },
                          normalizedPrefs
                        )
                      : null

                    return (
                      <PropertyCard
                        key={prop.id}
                        property={{ ...prop, is_favorite: isFav }}
                        isCompared={isCompared}
                        onToggleCompare={toggleCompare}
                        onToggleFavorite={handleToggleDiscoverFavorite}
                        matchScore={matchEval?.hasMeaningfulPreferences ? matchEval.score : null}
                        matchSummary={matchEval?.hasMeaningfulPreferences ? matchEval.explanation : undefined}
                        priority={idx < 3}
                      />
                    )
                  })}
                </div>
                {discoverTotalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={discoverPage <= 1}
                      onClick={() => setDiscoverPage((p) => Math.max(1, p - 1))}
                      className="font-bold gap-1"
                    >
                      <ChevronLeft className="w-4 h-4" /> Previous
                    </Button>
                    <span className="text-xs font-bold text-gray-600">
                      Page {discoverPage} of {discoverTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={discoverPage >= discoverTotalPages}
                      onClick={() => setDiscoverPage((p) => Math.min(discoverTotalPages, p + 1))}
                      className="font-bold gap-1"
                    >
                      Next <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="p-12 text-center text-xs text-gray-500 bg-white rounded-2xl border border-dashed border-gray-200 space-y-3">
                <p className="font-bold text-[#0F2D4A] text-sm">
                  No {discoverSubCategory || discoverCategory || 'matching'} properties are currently available.
                </p>
                <p>No published listings satisfy all active filters. Adjust or clear your search criteria to view available listings.</p>
                {(discoverSearch ||
                  discoverCategory ||
                  discoverSubCategory ||
                  discoverType ||
                  discoverCity ||
                  discoverMaxBudget) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setDiscoverSearch('')
                      setDiscoverCategory('')
                      setDiscoverSubCategory('')
                      setDiscoverType('')
                      setDiscoverCity('')
                      setDiscoverMaxBudget('')
                      setDiscoverSort('newest')
                      setDiscoverPage(1)
                    }}
                    className="font-bold"
                  >
                    Clear Search &amp; Filters
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 0: FIND MY IDEAL PROPERTY WIZARD */}
        {activeTab === 'wizard' && (
          <div className="space-y-6">
            <FindIdealPropertyWizard
              onCompareAdd={toggleCompare}
              onRequirementSaved={() => {
                fetchRequirements()
                switchTab('recommendations')
              }}
            />
          </div>
        )}

        {/* TAB 1: RECOMMENDATIONS */}
        {activeTab === 'recommendations' && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#10B981]" /> Intelligent Property Recommendations
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Ranked by the Multi-Criteria Decision-Making (MCDM) Weighted Sum Model
                  </CardDescription>
                </div>

                {requirements.length > 0 && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-gray-500 font-semibold">Active Preference:</span>
                    <select
                      value={selectedReqForRecs}
                      onChange={(e) => {
                        setSelectedReqForRecs(e.target.value)
                        const found = requirements.find((r) => r.id === e.target.value)
                        if (found) fetchRecommendationsForRequirement(found)
                      }}
                      className="p-2 border border-gray-200 rounded-lg bg-white font-semibold"
                    >
                      {requirements.map((r) => (
                        <option key={r.id} value={r.id}>{r.title} (≤ ₹{r.max_budget.toLocaleString()})</option>
                      ))}
                    </select>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoadingRecs ? (
                  <div className="p-12 text-center text-xs text-gray-500">
                    Computing multi-attribute matching scores...
                  </div>
                ) : recommendations.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recommendations.map((rec: any) => {
                      const prop = rec.property
                      const cs = rec.criteriaScores || {}
                      const pts = {
                        location: Math.round(((cs.location || 0) / 100) * 30),
                        budget: Math.round(((cs.budget || 0) / 100) * 30),
                        propertyType: Math.round(((cs.propertyType || 0) / 100) * 15),
                        bedrooms: Math.round(((cs.bedrooms || 0) / 100) * 15),
                        amenities: Math.round(((cs.amenities || 0) / 100) * 10),
                      }
                      const isCompared = compareItems.some((c) => c.id === prop.id)

                      return (
                        <Card key={prop.id} className="border-gray-200 shadow-xs flex flex-col justify-between overflow-hidden">
                          <div className="p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <Badge variant="mint" className="font-extrabold text-xs">
                                {rec.score}% Match
                              </Badge>
                              <span className="text-[11px] font-semibold text-gray-500 uppercase">
                                {prop.listing_type}
                              </span>
                            </div>

                            <h3 className="font-bold text-[#0F2D4A] text-sm line-clamp-1">
                              {prop.title}
                            </h3>

                            <div className="text-lg font-black text-[#0F2D4A]">
                              ₹{Number(prop.price).toLocaleString('en-IN')}
                            </div>

                            <div className="text-xs text-gray-500">
                              {[
                                prop.city,
                                prop.locality || null,
                                prop.bedrooms && prop.bedrooms > 0 ? `${prop.bedrooms} BHK` : null,
                                prop.area_sqft && prop.area_sqft > 0 ? `${prop.area_sqft} sq.ft` : null,
                              ]
                                .filter(Boolean)
                                .join(' • ')}
                            </div>

                            <div className="bg-slate-50 border border-gray-100 rounded-xl p-2.5 space-y-1 text-[11px]">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Location (30%)</span>
                                <span className="font-bold text-[#0F2D4A]">{pts.location}/30</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Budget (30%)</span>
                                <span className="font-bold text-[#0F2D4A]">{pts.budget}/30</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Property Type (15%)</span>
                                <span className="font-bold text-[#0F2D4A]">{pts.propertyType}/15</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Bedrooms (15%)</span>
                                <span className="font-bold text-[#0F2D4A]">{pts.bedrooms}/15</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Amenities (10%)</span>
                                <span className="font-bold text-[#0F2D4A]">{pts.amenities}/10</span>
                              </div>
                            </div>

                            <p className="text-[11px] text-[#10B981] font-semibold italic border-t pt-2 border-gray-100">
                              &ldquo;{rec.explanation}&rdquo;
                            </p>
                          </div>

                          <div className="p-3 bg-slate-50 border-t border-gray-100 flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleCompare({
                                    id: prop.id,
                                    title: prop.title,
                                    category: prop.category,
                                    sub_category: prop.sub_category,
                                    listing_type: prop.listing_type,
                                    price: Number(prop.price),
                                    area_sqft: prop.area_sqft || null,
                                    bedrooms: prop.bedrooms || null,
                                    bathrooms: prop.bathrooms || null,
                                    city: prop.city,
                                    locality: prop.locality || '',
                                    amenities: prop.amenities || [],
                                    verification_stage: prop.verification_stage,
                                    image_url: prop.image_url || '',
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                                  isCompared
                                    ? 'bg-[#10B981] text-white border-[#10B981]'
                                    : 'bg-white text-[#0F2D4A] border-gray-200 hover:border-[#0F2D4A]'
                                }`}
                              >
                                <Layers className="w-3 h-3" />
                                {isCompared ? 'Added to Compare' : 'Compare'}
                              </button>
                              <SharePropertyControl
                                id={prop.id}
                                title={prop.title}
                                price={Number(prop.price)}
                                listingType={prop.listing_type}
                                city={prop.city}
                                locality={prop.locality}
                                compact
                              />
                            </div>
                            <Link
                              href={`/property/${prop.id}`}
                              className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold' })}
                            >
                              View Details
                            </Link>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                ) : requirements.length === 0 ? (
                  <div className="p-12 text-center text-xs text-gray-500 bg-slate-50 rounded-2xl border border-dashed space-y-3">
                    <p className="font-bold text-[#0F2D4A] text-sm">
                      Save a requirement to see personalized MCDM match scores.
                    </p>
                    <p className="max-w-md mx-auto">
                      You can also browse all currently published properties immediately in the Discover Properties tab.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <Button
                        onClick={() => switchTab('discover')}
                        variant="secondary"
                        size="sm"
                        className="font-bold"
                      >
                        Browse Published Properties ({discoverTotalCount})
                      </Button>
                      <Button
                        onClick={() => switchTab('wizard')}
                        variant="outline"
                        size="sm"
                        className="font-bold"
                      >
                        Launch Guided Wizard
                      </Button>
                      <Button
                        onClick={() => setIsRequirementModalOpen(true)}
                        variant="primary"
                        size="sm"
                        className="font-bold"
                      >
                        Add Requirement
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="p-12 text-center text-xs text-gray-500 bg-slate-50 rounded-2xl border border-dashed space-y-3">
                    <p>No exact matching properties found for this requirement.</p>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <Button
                        onClick={() => switchTab('discover')}
                        variant="secondary"
                        size="sm"
                        className="font-bold"
                      >
                        Browse All Published Properties ({discoverTotalCount})
                      </Button>
                      <Button
                        onClick={() => setIsRequirementModalOpen(true)}
                        variant="primary"
                        size="sm"
                        className="font-bold"
                      >
                        Create or Adjust Preferences
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB: SAVED SEARCHES & PROPERTY ALERTS */}
        {activeTab === 'alerts' && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <Bell className="w-5 h-5 text-[#10B981]" /> Property Alerts
                  </CardTitle>
                  <CardDescription className="text-xs">
                    In-app notifications triggered automatically when new matching listings or price updates are published
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={fetchSavedSearches}
                  className="text-xs font-bold"
                >
                  Refresh Alerts
                </Button>
              </CardHeader>
              <CardContent>
                {isLoadingSavedSearches ? (
                  <div className="p-8 text-center text-xs text-gray-500">Loading alerts...</div>
                ) : propertyAlerts.length > 0 ? (
                  <div className="space-y-3">
                    {propertyAlerts.map((alert) => (
                      <div
                        key={alert.id}
                        className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          alert.is_read
                            ? 'bg-white border-gray-200'
                            : 'bg-emerald-50/50 border-[#10B981]/40'
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            {!alert.is_read && (
                              <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
                            )}
                            <span className="font-bold text-sm text-[#0F2D4A]">{alert.title}</span>
                          </div>
                          <p className="text-xs text-gray-600">{alert.message}</p>
                          <div className="text-[11px] text-gray-400">
                            {new Date(alert.created_at).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!alert.is_read && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleMarkAlertRead(alert.id)}
                              className="text-xs font-bold"
                            >
                              Mark Read
                            </Button>
                          )}
                          {alert.link && (
                            <Link
                              href={alert.link}
                              onClick={() => {
                                if (!alert.is_read) handleMarkAlertRead(alert.id)
                              }}
                              className={buttonVariants({
                                variant: 'primary',
                                size: 'sm',
                                className: 'text-xs font-bold gap-1',
                              })}
                            >
                              View Property <ExternalLink className="w-3.5 h-3.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500 bg-slate-50 rounded-xl border border-dashed">
                    No property alerts yet. Save a search in Discover Properties or Explore to receive instant alerts when matching properties are published.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <Bookmark className="w-5 h-5 text-[#10B981]" /> Saved Searches ({savedSearches.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Manage your saved discovery filters, toggle alert delivery, or re-run any search
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => switchTab('discover')}
                  className="text-xs font-bold"
                >
                  Create New in Discover
                </Button>
              </CardHeader>
              <CardContent>
                {savedSearches.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {savedSearches.map((item) => {
                      const c = (item.criteria || {}) as Record<string, any>
                      const isEditing = editingSavedSearchId === item.id
                      const exploreParams = new URLSearchParams()
                      if (c.q) exploreParams.set('q', String(c.q))
                      if (c.category) exploreParams.set('category', String(c.category))
                      if (c.sub_category) exploreParams.set('sub_category', String(c.sub_category))
                      if (c.listing_type) exploreParams.set('listing_type', String(c.listing_type))
                      if (c.city) exploreParams.set('city', String(c.city))
                      if (c.max_price) exploreParams.set('max_price', String(c.max_price))

                      return (
                        <div
                          key={item.id}
                          className="p-4 rounded-xl border border-gray-200 bg-white space-y-3 flex flex-col justify-between"
                        >
                          {isEditing ? (
                            <div className="space-y-2.5 text-xs">
                              <input
                                type="text"
                                value={editingSearchName}
                                onChange={(e) => setEditingSearchName(e.target.value)}
                                placeholder="Search name"
                                className="w-full px-3 py-2 border border-gray-200 rounded-lg font-semibold"
                              />
                              <div className="grid grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={editingSearchCity}
                                  onChange={(e) => setEditingSearchCity(e.target.value)}
                                  placeholder="City (e.g. Madurai)"
                                  className="px-3 py-2 border border-gray-200 rounded-lg"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={editingSearchMaxPrice}
                                  onChange={(e) => setEditingSearchMaxPrice(e.target.value)}
                                  placeholder="Max budget (₹)"
                                  className="px-3 py-2 border border-gray-200 rounded-lg"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => setEditingSavedSearchId(null)}
                                >
                                  Cancel
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  onClick={() => handleSaveEditedSearch(item)}
                                >
                                  Save Changes
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <h3 className="font-bold text-sm text-[#0F2D4A]">{item.name}</h3>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSavedSearchNotify(item)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border ${
                                      item.notify_on_match
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : 'bg-gray-100 text-gray-500 border-gray-200'
                                    }`}
                                  >
                                    {item.notify_on_match ? 'Alerts On' : 'Alerts Paused'}
                                  </button>
                                </div>
                                <div className="flex flex-wrap gap-1.5 text-[11px]">
                                  {c.sub_category && (
                                    <Badge variant="neutral">{String(c.sub_category)}</Badge>
                                  )}
                                  {!c.sub_category && c.category && (
                                    <Badge variant="neutral">{String(c.category)}</Badge>
                                  )}
                                  {c.listing_type && (
                                    <Badge variant="mint">{String(c.listing_type).toUpperCase()}</Badge>
                                  )}
                                  {c.city && <Badge variant="neutral">{String(c.city)}</Badge>}
                                  {c.max_price && (
                                    <Badge variant="neutral">
                                      Max ₹{Number(c.max_price).toLocaleString('en-IN')}
                                    </Badge>
                                  )}
                                  {c.q && <Badge variant="neutral">&ldquo;{String(c.q)}&rdquo;</Badge>}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100 text-xs">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDiscoverSearch(c.q ? String(c.q) : '')
                                      setDiscoverCategory(c.category ? String(c.category) : '')
                                      setDiscoverSubCategory(c.sub_category ? String(c.sub_category) : '')
                                      setDiscoverType(c.listing_type ? String(c.listing_type) : '')
                                      setDiscoverCity(c.city ? String(c.city) : '')
                                      setDiscoverMaxBudget(c.max_price ? String(c.max_price) : '')
                                      setDiscoverPage(1)
                                      switchTab('discover')
                                    }}
                                    className="text-[#10B981] hover:underline font-bold cursor-pointer"
                                  >
                                    Apply in Discover
                                  </button>
                                  <Link
                                    href={`/explore?${exploreParams.toString()}`}
                                    className="text-[#0F2D4A] hover:underline font-bold"
                                  >
                                    Open in Explore
                                  </Link>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingSavedSearchId(item.id)
                                      setEditingSearchName(item.name)
                                      setEditingSearchCity(c.city ? String(c.city) : '')
                                      setEditingSearchMaxPrice(c.max_price ? String(c.max_price) : '')
                                    }}
                                    title="Edit saved search"
                                    className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-[#0F2D4A] cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (window.confirm(`Delete saved search "${item.name}"?`)) {
                                        handleDeleteSavedSearch(item.id)
                                      }
                                    }}
                                    title="Delete saved search"
                                    className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:text-rose-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500 bg-slate-50 rounded-xl border border-dashed space-y-2">
                    <p>You have not saved any property searches yet.</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => switchTab('discover')}
                      className="font-bold"
                    >
                      Search &amp; Save Criteria
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 2: MY REQUIREMENTS */}
        {activeTab === 'requirements' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs text-gray-500 font-semibold">{requirements.length} Active Criteria Profiles</span>
              <Button
                onClick={() => setIsRequirementModalOpen(true)}
                variant="primary"
                size="sm"
                className="font-bold gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> New Requirement
              </Button>
            </div>

            {requirements.length === 0 ? (
              <Card className="border-dashed border-2 border-gray-200 p-10 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
                  <FileCheck className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#0F2D4A]">No Saved Requirements Yet</h3>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    Create a requirement profile to get personalized property matching scores and notifications when matching properties appear.
                  </p>
                </div>
                <Button
                  onClick={() => setIsRequirementModalOpen(true)}
                  variant="secondary"
                  size="sm"
                  className="font-bold gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Property Requirement
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {requirements.map((req) => (
                  <Card key={req.id} className="border-gray-200 shadow-xs">
                    <CardHeader className="flex flex-row items-start justify-between pb-2">
                      <div>
                        <CardTitle className="text-sm font-bold text-[#0F2D4A]">{req.title}</CardTitle>
                        <CardDescription className="text-xs">
                          {req.city} {req.locality ? `(${req.locality})` : ''} • {req.transaction_type.toUpperCase()}
                        </CardDescription>
                      </div>
                      <button
                        onClick={() => handleDeleteRequirement(req.id)}
                        className="text-gray-400 hover:text-rose-600 transition-colors"
                        title="Delete requirement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </CardHeader>
                    <CardContent className="space-y-3 text-xs">
                      <div className="flex justify-between p-2 bg-slate-50 rounded">
                        <span className="text-gray-500">Max Budget:</span>
                        <span className="font-bold">₹{req.max_budget.toLocaleString()} {req.flexible_budget ? '(Flexible)' : '(Strict)'}</span>
                      </div>
                      <div className="flex justify-between p-2 bg-slate-50 rounded">
                        <span className="text-gray-500">Bedrooms:</span>
                        <span className="font-bold">{req.bedrooms} BHK</span>
                      </div>
                      <div className="flex justify-end pt-2">
                        <Button
                          onClick={() => {
                            setSelectedReqForRecs(req.id)
                            fetchRecommendationsForRequirement(req)
                            switchTab('recommendations')
                          }}
                          variant="outline"
                          size="sm"
                          className="font-bold gap-1 text-[#10B981]"
                        >
                          <Scale className="w-3.5 h-3.5" /> View Matched Listings
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FAVORITES */}
        {activeTab === 'favorites' && (
          <div className="space-y-6">
            {favorites.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {favorites.map((fav) => (
                  <Card key={fav.id} className="border-gray-200 overflow-hidden shadow-xs flex flex-col justify-between">
                    <div className="p-4 space-y-2">
                      <h3 className="font-bold text-[#0F2D4A] text-sm line-clamp-1">{fav.title}</h3>
                      <div className="text-xs text-gray-500">{fav.city}</div>
                      <div className="text-lg font-black text-[#0F2D4A]">{fav.price}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border-t flex justify-between items-center text-xs">
                      <Link
                        href={`/property/${fav.propertyId}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold' })}
                      >
                        View
                      </Link>
                      <button
                        onClick={() => handleRemoveFavorite(fav.id)}
                        className="text-rose-600 hover:underline font-semibold"
                      >
                        Remove
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center text-xs text-gray-500 bg-slate-50 rounded-2xl border border-dashed">
                No saved properties yet. Browse properties in Explore to save your favorites.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: MY OFFERS */}
        {activeTab === 'offers' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#0F2D4A]">Submitted Purchase & Rent Offers ({offersList.length})</CardTitle>
              <CardDescription className="text-xs">Track active negotiations and owner responses</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {offersList.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Listed Price</th>
                        <th className="px-5 py-3">Your Offer</th>
                        <th className="px-5 py-3">Counter Offer</th>
                        <th className="px-5 py-3">Public Consent</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {offersList.map((off: any) => (
                        <tr key={off.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">
                            <Link href={`/property/${off.property_id}`} className="hover:text-[#10B981]">
                              {off.properties?.title || 'Property Listing'}
                            </Link>
                          </td>
                          <td className="px-5 py-4">₹{Number(off.properties?.price || 0).toLocaleString('en-IN')}</td>
                          <td className="px-5 py-4 font-bold text-[#10B981]">₹{Number(off.offer_amount).toLocaleString('en-IN')}</td>
                          <td className="px-5 py-4 font-semibold text-amber-700">
                            {off.counter_amount ? `₹${Number(off.counter_amount).toLocaleString('en-IN')}` : '—'}
                          </td>
                          <td className="px-5 py-4">
                            {['pending', 'countered'].includes(off.status) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handleCustomerOfferAction(off.id, 'update_consent', !off.is_anonymous_consented)
                                }
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-colors ${
                                  off.is_anonymous_consented
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                }`}
                              >
                                {off.is_anonymous_consented ? 'Consented (Public)' : 'Private Only'}
                              </button>
                            ) : (
                              <span className="text-[11px] text-gray-400">
                                {off.is_anonymous_consented ? 'Consented' : 'Private'}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-4">
                            <Badge variant={off.status === 'accepted' ? 'emerald' : off.status === 'rejected' || off.status === 'withdrawn' ? 'neutral' : 'warning'}>
                              {off.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                            {off.status === 'countered' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCustomerOfferAction(off.id, 'accept')}
                                  className="text-emerald-700 hover:underline font-bold cursor-pointer"
                                >
                                  Accept Counter
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCustomerOfferAction(off.id, 'reject')}
                                  className="text-amber-700 hover:underline font-semibold cursor-pointer"
                                >
                                  Decline
                                </button>
                              </>
                            )}
                            {['pending', 'countered'].includes(off.status) && (
                              <button
                                type="button"
                                onClick={() => handleCustomerOfferAction(off.id, 'withdraw')}
                                className="text-rose-600 hover:underline font-semibold cursor-pointer"
                              >
                                Withdraw
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-gray-500">No offers submitted yet.</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 5: VISIT BOOKINGS */}
        {activeTab === 'visits' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#0F2D4A]">Scheduled Property Visits ({visitsList.length})</CardTitle>
              <CardDescription className="text-xs">Conflict-free visit reservations</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Three-Hour Visit Scheduling Buffer Notice */}
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-950 flex items-start gap-3">
                <Clock className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                <div className="space-y-1">
                  <div className="font-bold text-emerald-900">
                    PropNexa Unrushed Visit Commitment (3-Hour Scheduling Policy)
                  </div>
                  <p className="text-emerald-800 leading-relaxed">
                    We maintain a minimum 3-hour gap between appointments for the same property owner.
                    Your scheduled time represents your agreed <strong>arrival time</strong>. You have adequate time to inspect the property, consult with family, and ask questions without feeling rushed—we never force a visit to end prematurely.
                  </p>
                </div>
              </div>

              {visitsList.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Visit Time</th>
                        <th className="px-5 py-3">Owner Contact</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {visitsList.map((v: any) => (
                        <tr key={v.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">{v.properties?.title}</td>
                          <td className="px-5 py-4">
                            {new Date(v.start_time).toLocaleString()} – {new Date(v.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-5 py-4">{v.owner?.full_name || 'Owner'}</td>
                          <td className="px-5 py-4">
                            <Badge variant={v.status === 'confirmed' ? 'emerald' : v.status === 'cancelled' ? 'neutral' : 'warning'}>
                              {v.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            {v.status !== 'cancelled' && v.status !== 'completed' && (
                              <button
                                onClick={() => handleCancelVisit(v.id)}
                                className="text-rose-600 hover:underline font-semibold"
                              >
                                Cancel Visit
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-gray-500">No scheduled visits yet.</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 6: MY INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">My Submitted Inquiries ({inquiriesList.length})</CardTitle>
                <CardDescription className="text-xs">Formal contact inquiries sent from property listings</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {inquiriesList.length > 0 ? (
                  <div className="divide-y divide-gray-100 text-xs">
                    {inquiriesList.map((inq: any) => (
                      <div key={inq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-1">
                          <Link href={`/property/${inq.property_id}`} className="font-bold text-[#0F2D4A] hover:text-[#10B981]">
                            {inq.properties?.title || 'Property Listing'}
                          </Link>
                          <p className="text-gray-600">{inq.message}</p>
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {new Date(inq.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500">No formal property inquiries submitted yet.</div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* CREATE REQUIREMENT MODAL */}
        {isRequirementModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <Scale className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">Define Property Requirements</h3>
                </div>
                <button onClick={() => setIsRequirementModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateRequirement} className="space-y-4">
                <div>
                  <label className="font-semibold block mb-1">Requirement Title</label>
                  <input
                    type="text"
                    value={newReqTitle}
                    onChange={(e) => setNewReqTitle(e.target.value)}
                    placeholder="e.g. 3BHK Rental in Adyar for Family"
                    className="w-full p-2.5 border rounded-xl"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Listing Type</label>
                    <select
                      value={newReqListingType}
                      onChange={(e) => setNewReqListingType(e.target.value)}
                      className="w-full p-2.5 border rounded-xl bg-white"
                    >
                      <option value="rent">Rent</option>
                      <option value="sale">Sale / Buy</option>
                      <option value="lease">Lease</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Category</label>
                    <select
                      value={newReqCategory}
                      onChange={(e) => setNewReqCategory(e.target.value)}
                      className="w-full p-2.5 border rounded-xl bg-white"
                    >
                      <option value="residential">Residential</option>
                      <option value="commercial">Commercial</option>
                      <option value="land">Plot / Land</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">City</label>
                    <input
                      type="text"
                      value={newReqCity}
                      onChange={(e) => setNewReqCity(e.target.value)}
                      className="w-full p-2.5 border rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Preferred Locality</label>
                    <input
                      type="text"
                      value={newReqLocality}
                      onChange={(e) => setNewReqLocality(e.target.value)}
                      placeholder="e.g. Adyar, OMR"
                      className="w-full p-2.5 border rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1">Maximum Budget (₹)</label>
                    <input
                      type="number"
                      value={newReqMaxBudget}
                      onChange={(e) => setNewReqMaxBudget(e.target.value)}
                      className="w-full p-2.5 border rounded-xl"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Bedrooms</label>
                    <select
                      value={newReqBedrooms}
                      onChange={(e) => setNewReqBedrooms(e.target.value)}
                      className="w-full p-2.5 border rounded-xl bg-white"
                    >
                      <option value="1">1 BHK</option>
                      <option value="2">2 BHK</option>
                      <option value="3">3 BHK</option>
                      <option value="4">4+ BHK</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="newReqFlex"
                    checked={newReqFlexible}
                    onChange={(e) => setNewReqFlexible(e.target.checked)}
                    className="rounded text-[#10B981]"
                  />
                  <label htmlFor="newReqFlex" className="text-gray-600 font-medium">
                    Allow flexible budget (Graduated match score for slightly higher prices)
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t">
                  <Button variant="outline" type="button" onClick={() => setIsRequirementModalOpen(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={isSubmittingReq} className="font-bold">
                    {isSubmittingReq ? 'Saving...' : 'Save & Compute Matches'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  )
}

export default function CustomerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB] text-xs text-gray-500">
          Loading Customer Portal...
        </div>
      }
    >
      <CustomerDashboardContent />
    </Suspense>
  )
}
