'use client'

import React, { useState, useEffect, Suspense } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  Building2,
  Plus,
  ShieldCheck,
  Eye,
  CheckCircle2,
  X,
  Settings,
  CalendarCheck,
  Tag,
  Scale,
  DollarSign,
  TrendingUp,
  Clock,
  Play,
  Pause,
  ArrowRight,
  MessageSquare,
  AlertCircle,
  Edit3,
  EyeOff,
  Trash2,
  LogOut,
  Loader2,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { createClient } from '@/lib/supabase/client'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'

const ConversationsInbox = dynamic(
  () => import('@/components/ui/ConversationsInbox').then((m) => m.ConversationsInbox),
  { ssr: false, loading: () => <div className="p-8 text-center text-sm text-gray-500">Loading conversations...</div> }
)

export interface OwnerPropertyItem {
  id: string
  title: string
  category: string
  sub_category?: string
  listing_type: string
  price: number
  status: string
  verification_stage: string
  city: string
  show_offers_and_interests?: boolean
}

type OwnerTab = 'analytics' | 'listings' | 'matching' | 'offers' | 'visits' | 'inquiries'
const VALID_OWNER_TABS: OwnerTab[] = ['analytics', 'listings', 'matching', 'offers', 'visits', 'inquiries']

function OwnerDashboardContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const tabQuery = searchParams?.get('tab') as OwnerTab | null
  const portalSession = usePortalSession()
  const hasServerOwnerSession = portalSession?.role === 'owner' && Boolean(portalSession.userId)

  const [activeTab, setActiveTab] = useState<OwnerTab>(
    tabQuery && VALID_OWNER_TABS.includes(tabQuery) ? tabQuery : 'analytics'
  )
  const [currentUserId, setCurrentUserId] = useState<string | null>(
    hasServerOwnerSession ? portalSession!.userId : null
  )
  const [ownerName, setOwnerName] = useState(
    hasServerOwnerSession && portalSession?.fullName ? portalSession.fullName : 'Property Owner'
  )
  const [isInitializing, setIsInitializing] = useState(!hasServerOwnerSession)
  const [initError, setInitError] = useState<string | null>(null)
  const [listings, setListings] = useState<OwnerPropertyItem[]>([])
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (tabQuery && VALID_OWNER_TABS.includes(tabQuery)) {
      setActiveTab(tabQuery)
    } else if (!tabQuery) {
      setActiveTab('analytics')
    }
  }, [tabQuery])

  const switchTab = (nextTab: OwnerTab) => {
    setActiveTab(nextTab)
    router.push(`/owner?tab=${nextTab}`, { scroll: false })
  }

  // Analytics State
  const [analytics, setAnalytics] = useState<any>(null)
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false)

  // Reverse Matching State
  const [selectedPropForMatch, setSelectedPropForMatch] = useState<string>('')
  const [matchingRequirements, setMatchingRequirements] = useState<any[]>([])
  const [isLoadingMatches, setIsLoadingMatches] = useState(false)

  // Offers State
  const [offersList, setOffersList] = useState<any[]>([])
  const [counterInput, setCounterInput] = useState<{ [offerId: string]: string }>({})

  // Visits State
  const [visitsList, setVisitsList] = useState<any[]>([])
  const [newSlotPropId, setNewSlotPropId] = useState('')
  const [newSlotStart, setNewSlotStart] = useState('')
  const [newSlotEnd, setNewSlotEnd] = useState('')
  const [isCreatingSlot, setIsCreatingSlot] = useState(false)
  const [slotSuccessMsg, setSlotSuccessMsg] = useState('')
  const [slotErrorMsg, setSlotErrorMsg] = useState('')

  // Inquiries State
  const [inquiriesList, setInquiriesList] = useState<any[]>([])

  const loadOwnerPortal = async () => {
    if (!hasServerOwnerSession) {
      setIsInitializing(true)
    }
    setInitError(null)
    try {
      const supabase = createClient()
      let resolvedUserId = hasServerOwnerSession ? portalSession!.userId : null

      if (!resolvedUserId) {
        const {
          data: { user },
          error: authErr,
        } = await supabase.auth.getUser()

        if (authErr || !user) {
          router.replace('/login?portal=owner&redirect=/owner')
          return
        }

        const profile = await fetchOwnProfile(supabase, user.id)
        if (!profile) {
          setInitError('Unable to verify your property owner profile. Please refresh or sign in again.')
          return
        }

        if (profile.role === 'customer') {
          router.replace('/customer')
          return
        }
        if (profile.role === 'admin') {
          router.replace('/admin')
          return
        }

        resolvedUserId = user.id
        setCurrentUserId(user.id)
        if (profile.full_name) {
          setOwnerName(profile.full_name)
        }
      }

      const [propsRes, inqsRes] = await Promise.all([
        supabase
          .from('properties')
          .select('id, title, category, sub_category, listing_type, price, verification_stage, status, city, show_offers_and_interests')
          .eq('owner_id', resolvedUserId)
          .order('created_at', { ascending: false }),
        supabase
          .from('inquiries')
          .select('*, properties(title), sender:sender_id(full_name)')
          .eq('recipient_id', resolvedUserId)
          .order('created_at', { ascending: false }),
        fetchAnalytics(),
        fetchOffers(),
        fetchVisits(),
      ])

      if (propsRes.data) {
        const userProps = propsRes.data
        setListings(
          userProps.map((p: any) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            sub_category: p.sub_category,
            listing_type: p.listing_type,
            price: Number(p.price),
            status: p.status,
            verification_stage: p.verification_stage,
            city: p.city,
            show_offers_and_interests: Boolean(p.show_offers_and_interests),
          }))
        )

        if (userProps.length > 0) {
          setSelectedPropForMatch(userProps[0].id)
        }
      }

      if (inqsRes.data) setInquiriesList(inqsRes.data)
    } catch (err: unknown) {
      setInitError(err instanceof Error ? err.message : 'Failed to load property owner portal.')
    } finally {
      setIsInitializing(false)
    }
  }

  useEffect(() => {
    loadOwnerPortal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchAnalytics = async () => {
    setIsLoadingAnalytics(true)
    try {
      const res = await fetch('/api/analytics/owner')
      if (res.ok) {
        const data = await res.json()
        setAnalytics(data)
      }
    } catch (err) {
      console.error('Failed to load owner analytics:', err)
    } finally {
      setIsLoadingAnalytics(false)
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
      const res = await fetch('/api/visits?view=owner_requests')
      if (res.ok) {
        const data = await res.json()
        setVisitsList(data.bookings || [])
      }
    } catch (err) {
      console.error('Failed to load visits:', err)
    }
  }

  const handleFetchReverseMatches = async (propertyId: string) => {
    if (!propertyId) return
    setIsLoadingMatches(true)
    try {
      const res = await fetch('/api/reverse-matching', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ property_id: propertyId }),
      })
      if (res.ok) {
        const data = await res.json()
        setMatchingRequirements(data.matches || [])
      }
    } catch (err) {
      console.error('Reverse matching failed:', err)
    } finally {
      setIsLoadingMatches(false)
    }
  }

  // Listing Lifecycle Status Transition (Pause, Reactivate, Unpublish, Mark Sold/Rented)
  const handleUpdateListingStatus = async (propertyId: string, nextStatus: string) => {
    setActionFeedback(null)
    try {
      const res = await fetch('/api/properties', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: propertyId, status: nextStatus }),
      })
      const data = await res.json()
      if (res.ok) {
        setListings((prev) =>
          prev.map((p) => (p.id === propertyId ? { ...p, status: nextStatus } : p))
        )
        setActionFeedback({ type: 'success', message: `Listing status updated to ${nextStatus}.` })
        fetchAnalytics()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Failed to update listing status.' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', message: 'Failed to update listing status.' })
      console.error('Failed to transition listing status:', err)
    }
  }

  // Delete Property Listing
  const handleDeleteListing = async (propertyId: string) => {
    setIsDeletingId(propertyId)
    setActionFeedback(null)
    try {
      const res = await fetch(`/api/properties?id=${propertyId}`, { method: 'DELETE' })
      const data = await res.json()
      if (res.ok) {
        setListings((prev) => prev.filter((p) => p.id !== propertyId))
        setConfirmDeleteId(null)
        setActionFeedback({ type: 'success', message: 'Property listing deleted permanently.' })
        fetchAnalytics()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Failed to delete property listing.' })
      }
    } catch {
      setActionFeedback({ type: 'error', message: 'Network error deleting property listing.' })
    } finally {
      setIsDeletingId(null)
    }
  }

  // Offer & Interest Transparency Toggle (optimistic update with rollback on error)
  const handleToggleTransparency = async (propertyId: string, currentVal: boolean) => {
    setActionFeedback(null)
    const nextVal = !currentVal
    setListings((prev) =>
      prev.map((p) => (p.id === propertyId ? { ...p, show_offers_and_interests: nextVal } : p))
    )
    try {
      const res = await fetch('/api/properties', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: propertyId,
          show_offers_and_interests: nextVal,
        }),
      })
      const data = await res.json()

      if (res.ok) {
        setActionFeedback({
          type: 'success',
          message: `Public offers & customer interest transparency ${nextVal ? 'enabled' : 'disabled'}.`,
        })
      } else {
        setListings((prev) =>
          prev.map((p) => (p.id === propertyId ? { ...p, show_offers_and_interests: currentVal } : p))
        )
        setActionFeedback({ type: 'error', message: data.error || 'Failed to update transparency setting.' })
      }
    } catch (err) {
      setListings((prev) =>
        prev.map((p) => (p.id === propertyId ? { ...p, show_offers_and_interests: currentVal } : p))
      )
      setActionFeedback({ type: 'error', message: 'Failed to toggle transparency setting.' })
      console.error('Failed to toggle transparency:', err)
    }
  }

  // Offer Actions
  const handleOfferAction = async (offerId: string, action: 'accept' | 'reject' | 'counter') => {
    setActionFeedback(null)
    try {
      const body: any = { offer_id: offerId, action }
      if (action === 'counter') {
        const amt = parseFloat(counterInput[offerId] || '0')
        if (amt <= 0) {
          setActionFeedback({ type: 'error', message: 'Please enter a valid positive counteroffer amount.' })
          return
        }
        body.counter_amount = amt
      }

      const res = await fetch('/api/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()

      if (res.ok) {
        setActionFeedback({ type: 'success', message: `Offer ${action}ed successfully.` })
        fetchOffers()
        fetchAnalytics()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Failed to process offer action.' })
      }
    } catch (err) {
      setActionFeedback({ type: 'error', message: 'Offer action failed.' })
      console.error('Offer action failed:', err)
    }
  }

  // Visit Actions
  const handleVisitAction = async (bookingId: string, status: string) => {
    setActionFeedback(null)
    try {
      const res = await fetch('/api/visits', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: bookingId, status }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setActionFeedback({ type: 'success', message: `Visit request marked as ${status}.` })
        fetchVisits()
        fetchAnalytics()
      } else {
        setActionFeedback({ type: 'error', message: data.error || 'Failed to update visit status.' })
      }
    } catch (err) {
      console.error('Visit action failed:', err)
      setActionFeedback({ type: 'error', message: 'Network error updating visit status.' })
    }
  }

  // Create Availability Slot
  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newSlotPropId || !newSlotStart || !newSlotEnd) return

    setIsCreatingSlot(true)
    setSlotSuccessMsg('')
    setSlotErrorMsg('')
    try {
      const res = await fetch('/api/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_slot',
          slot: {
            property_id: newSlotPropId,
            start_time: new Date(newSlotStart).toISOString(),
            end_time: new Date(newSlotEnd).toISOString(),
            is_available: true,
          },
        }),
      })
      const data = await res.json().catch(() => ({}))

      if (res.ok) {
        setSlotSuccessMsg('Visit availability slot created successfully.')
        setNewSlotStart('')
        setNewSlotEnd('')
      } else {
        setSlotErrorMsg(data.error || 'Failed to create availability slot.')
      }
    } catch (err) {
      console.error('Slot creation failed:', err)
      setSlotErrorMsg('Network error creating availability slot.')
    } finally {
      setIsCreatingSlot(false)
    }
  }

  const handleOwnerLogout = async () => {
    const supabase = createClient()
    await Promise.allSettled([
      fetch('/api/auth/logout', { method: 'POST' }),
      supabase.auth.signOut({ scope: 'local' }),
    ])
    window.location.assign('/login?portal=owner')
  }

  if (isInitializing) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
          <div className="h-36 rounded-3xl bg-slate-200/70 animate-pulse" />
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
            <span>Loading Property Owner Portal...</span>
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
        
        {/* Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Property Owner Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome, {ownerName}</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Manage your property listings, respond to customer inquiries & offers, and coordinate visit appointments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/owner/create-listing"
              className={buttonVariants({ variant: 'primary', className: 'font-bold gap-1.5 shadow-md' })}
            >
              <Plus className="w-4 h-4" /> Add Property
            </Link>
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
              onClick={handleOwnerLogout}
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
            <Button variant="outline" size="sm" onClick={loadOwnerPortal} className="font-bold bg-white">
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
            onClick={() => switchTab('analytics')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <TrendingUp className="w-4 h-4" /> Owner Overview & Views
          </button>

          <button
            onClick={() => switchTab('listings')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'listings'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Building2 className="w-4 h-4" /> My Properties ({listings.length})
          </button>

          <button
            onClick={() => {
              switchTab('matching')
              if (selectedPropForMatch) handleFetchReverseMatches(selectedPropForMatch)
            }}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'matching'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Scale className="w-4 h-4" /> Interested Customers
          </button>

          <button
            onClick={() => switchTab('offers')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'offers'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <DollarSign className="w-4 h-4" /> Offers ({offersList.length})
          </button>

          <button
            onClick={() => switchTab('visits')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'visits'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <CalendarCheck className="w-4 h-4" /> Visit Requests ({visitsList.length})
          </button>

          <button
            onClick={() => switchTab('inquiries')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'inquiries'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Customer Inquiries & Messages ({inquiriesList.length})
          </button>
        </div>

        {/* TAB 1: ANALYTICS */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Card className="border-l-4 border-l-blue-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Total Property Views</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.summary.totalViews || 0}
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.summary.uniqueViews || 0} Unique Viewers
                    </div>
                  </div>
                  <Eye className="w-8 h-8 text-blue-500" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-[#10B981]">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Inquiries & Leads</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.summary.totalInquiries || 0}
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.summary.favoriteCount || 0} Customer Favorites
                    </div>
                  </div>
                  <MessageSquare className="w-8 h-8 text-[#10B981]" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-purple-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Visits Scheduled</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.summary.totalVisits || 0}
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.summary.completedVisits || 0} Completed Visits
                    </div>
                  </div>
                  <CalendarCheck className="w-8 h-8 text-purple-500" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-amber-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Inquiry-to-Visit Rate</span>
                    <span className="text-2xl font-extrabold text-amber-600">
                      {analytics?.summary.conversionRate || '0.0%'}
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      Database Aggregated Conversion
                    </div>
                  </div>
                  <TrendingUp className="w-8 h-8 text-amber-500" />
                </CardContent>
              </Card>
            </div>

            {/* Property Performance Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Listing Engagement Breakdown</CardTitle>
                <CardDescription className="text-xs">Individual property view counts, leads, and conversion events</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Price</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Views</th>
                        <th className="px-5 py-3">Inquiries</th>
                        <th className="px-5 py-3">Visits</th>
                        <th className="px-5 py-3">Saved Favorites</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {analytics?.propertiesBreakdown?.map((p: any) => (
                        <tr key={p.id}>
                          <td className="px-5 py-3 font-bold text-[#0F2D4A]">{p.title}</td>
                          <td className="px-5 py-3">₹{p.price.toLocaleString('en-IN')}</td>
                          <td className="px-5 py-3">
                            <Badge variant={p.status === 'published' ? 'emerald' : 'neutral'}>{p.status}</Badge>
                          </td>
                          <td className="px-5 py-3 font-semibold">{p.views}</td>
                          <td className="px-5 py-3 font-semibold">{p.inquiries}</td>
                          <td className="px-5 py-3 font-semibold">{p.visits}</td>
                          <td className="px-5 py-3 font-semibold">{p.favorites}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Price Change Audit Log */}
            {analytics?.priceHistory?.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base text-[#0F2D4A]">Price Revision History</CardTitle>
                  <CardDescription className="text-xs">Database audit trail of price adjustments</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {analytics.priceHistory.map((ph: any) => (
                    <div key={ph.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between border">
                      <div>
                        <span className="font-bold text-[#0F2D4A]">{ph.properties?.title}: </span>
                        <span>₹{Number(ph.old_price).toLocaleString()} ➜ </span>
                        <span className="font-bold text-[#10B981]">₹{Number(ph.new_price).toLocaleString()}</span>
                      </div>
                      <span className="text-gray-400 text-[11px]">{new Date(ph.created_at).toLocaleDateString()}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* TAB 2: MY LISTINGS */}
        {activeTab === 'listings' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <span className="text-xs text-gray-500 font-semibold">{listings.length} Properties in Portfolio</span>
              <Link
                href="/owner/create-listing"
                className={buttonVariants({ variant: 'primary', size: 'sm', className: 'font-bold gap-1' })}
              >
                <Plus className="w-3.5 h-3.5" /> Create Listing
              </Link>
            </div>

            {listings.length === 0 ? (
              <Card className="border-dashed border-2 border-gray-200 p-12 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
                  <Building2 className="w-8 h-8" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">No Properties Listed Yet</h3>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    You have not added any properties to your portfolio. Create your first listing to start receiving inquiries, offers, and visit appointments.
                  </p>
                </div>
                <Link
                  href="/owner/create-listing"
                  className={buttonVariants({ variant: 'secondary', className: 'font-bold gap-1.5 shadow-sm' })}
                >
                  <Plus className="w-4 h-4" /> Add Your First Property
                </Link>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {listings.map((prop) => (
                <Card key={prop.id} className="border-gray-200 shadow-xs flex flex-col justify-between">
                  <CardHeader className="space-y-1">
                    <div className="flex items-center justify-between">
                      <Badge variant="neutral" className="text-[10px] uppercase font-bold">
                        {prop.category} • {prop.listing_type}
                      </Badge>
                      <Badge variant={prop.status === 'published' ? 'emerald' : prop.status === 'paused' ? 'warning' : 'neutral'}>
                        {prop.status}
                      </Badge>
                    </div>
                    <CardTitle className="text-base font-bold text-[#0F2D4A] line-clamp-1">
                      {prop.title}
                    </CardTitle>
                    <CardDescription className="text-xs">{prop.city}</CardDescription>
                    {(prop.status === 'draft' || prop.status === 'under_review') && (
                      <p className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 mt-1">
                        Hidden from normal users until published.
                      </p>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="text-xl font-extrabold text-[#0F2D4A]">
                      ₹{prop.price.toLocaleString('en-IN')}
                    </div>

                    {/* Customer Offers & Interests Transparency Setting */}
                    <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-gray-100 text-xs">
                      <div className="flex items-center gap-1.5 font-medium text-gray-700">
                        {prop.show_offers_and_interests ? (
                          <Eye className="w-3.5 h-3.5 text-[#10B981]" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5 text-gray-400" />
                        )}
                        <span>Public Offers & Interests:</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleTransparency(prop.id, Boolean(prop.show_offers_and_interests))}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-all cursor-pointer ${
                          prop.show_offers_and_interests
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                        }`}
                      >
                        {prop.show_offers_and_interests ? 'Visible (On)' : 'Hidden (Off)'}
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 text-xs">
                      <Link
                        href={`/owner/create-listing?edit=${prop.id}`}
                        className={buttonVariants({
                          variant: 'outline',
                          size: 'sm',
                          className: 'font-bold gap-1 text-[#0F2D4A] hover:bg-slate-100',
                        })}
                      >
                        <Edit3 className="w-3 h-3 text-[#10B981]" /> Edit Listing
                      </Link>

                      {prop.status === 'published' ? (
                        <Button
                          onClick={() => handleUpdateListingStatus(prop.id, 'paused')}
                          variant="outline"
                          size="sm"
                          className="font-bold text-amber-600 gap-1"
                        >
                          <Pause className="w-3 h-3" /> Pause
                        </Button>
                      ) : prop.status === 'paused' ? (
                        <Button
                          onClick={() => handleUpdateListingStatus(prop.id, 'published')}
                          variant="outline"
                          size="sm"
                          className="font-bold text-emerald-600 gap-1"
                        >
                          <Play className="w-3 h-3" /> Reactivate
                        </Button>
                      ) : (prop.status === 'draft' || prop.status === 'under_review') ? (
                        <Button
                          onClick={() => handleUpdateListingStatus(prop.id, 'published')}
                          variant="outline"
                          size="sm"
                          className="font-bold text-emerald-600 gap-1"
                        >
                          <Play className="w-3 h-3" /> Publish
                        </Button>
                      ) : null}

                      {prop.status === 'published' && (
                        <Button
                          onClick={() => handleUpdateListingStatus(prop.id, prop.listing_type === 'rent' ? 'rented' : 'sold')}
                          variant="outline"
                          size="sm"
                          className="font-bold text-gray-700"
                        >
                          Mark {prop.listing_type === 'rent' ? 'Rented' : 'Sold'}
                        </Button>
                      )}

                      <Link
                        href={`/property/${prop.id}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold' })}
                      >
                        View
                      </Link>

                      {prop.status === 'published' && (
                        <Button
                          onClick={() => handleUpdateListingStatus(prop.id, 'draft')}
                          variant="outline"
                          size="sm"
                          className="font-bold text-gray-600"
                        >
                          Unpublish
                        </Button>
                      )}

                      {confirmDeleteId === prop.id ? (
                        <div className="flex items-center gap-1.5 w-full pt-1">
                          <Button
                            onClick={() => handleDeleteListing(prop.id)}
                            variant="outline"
                            size="sm"
                            disabled={isDeletingId === prop.id}
                            className="font-bold bg-rose-600 text-white hover:bg-rose-700 border-rose-600"
                          >
                            {isDeletingId === prop.id ? 'Deleting...' : 'Confirm Delete'}
                          </Button>
                          <Button
                            onClick={() => setConfirmDeleteId(null)}
                            variant="outline"
                            size="sm"
                            className="font-bold"
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          onClick={() => setConfirmDeleteId(prop.id)}
                          variant="outline"
                          size="sm"
                          className="font-bold text-rose-600 hover:bg-rose-50 gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          </div>
        )}

        {/* TAB 3: INTERESTED CUSTOMERS */}
        {activeTab === 'matching' && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                  <Scale className="w-5 h-5 text-[#10B981]" /> Interested Customers (Demand Matching)
                </CardTitle>
                <CardDescription className="text-xs">
                  Discover prospective customers and buyers whose requirements match your property specifications.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {listings.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <Scale className="w-8 h-8 text-gray-300 mx-auto" />
                    <p className="text-xs text-gray-500">No properties available for matching. List your first property to view matching customer requirements.</p>
                    <Link
                      href="/owner/create-listing"
                      className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold' })}
                    >
                      <Plus className="w-3.5 h-3.5 mr-1 text-[#10B981]" /> Add Property
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                      <select
                        value={selectedPropForMatch}
                        onChange={(e) => {
                          setSelectedPropForMatch(e.target.value)
                          handleFetchReverseMatches(e.target.value)
                        }}
                        className="p-2.5 border border-gray-200 rounded-xl text-xs font-semibold bg-white w-full sm:w-auto"
                      >
                        {listings.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} (₹{p.price.toLocaleString()})
                          </option>
                        ))}
                      </select>

                      <Button
                        onClick={() => handleFetchReverseMatches(selectedPropForMatch)}
                        variant="primary"
                        size="sm"
                        disabled={isLoadingMatches || !selectedPropForMatch}
                        className="font-bold"
                      >
                        {isLoadingMatches ? 'Evaluating Requirements...' : 'Compute Matches'}
                      </Button>
                    </div>
                  </>
                )}

                {matchingRequirements.length > 0 ? (
                  <div className="space-y-3 pt-2">
                    {matchingRequirements.map((match: any, idx: number) => (
                      <div key={idx} className="p-4 bg-white rounded-xl border border-gray-200 shadow-2xs space-y-2 text-xs">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-[#0F2D4A] text-sm">{match.requirement.title}</span>
                          <Badge variant="mint" className="text-xs font-extrabold">
                            {match.score}% Match
                          </Badge>
                        </div>
                        <div className="text-gray-600">
                          Budget: Up to ₹{match.requirement.max_budget.toLocaleString()} • Locality: {match.requirement.locality || match.requirement.city} • BHK: {match.requirement.bedrooms || 'Any'}
                        </div>
                        <div className="text-[11px] text-[#10B981] font-semibold italic">
                          &ldquo;{match.explanation}&rdquo;
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500 bg-slate-50 rounded-xl border border-dashed">
                    Select a property and click &ldquo;Compute Matches&rdquo; to find suitable customer requirements.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 4: OFFERS & COUNTEROFFERS */}
        {activeTab === 'offers' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-[#0F2D4A]">Purchase & Rental Offers ({offersList.length})</CardTitle>
              <CardDescription className="text-xs">
                Review, accept, reject, or counter customer and buyer proposals. An accepted offer is an agreement in principle and not a legally binding conveyance.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {offersList.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Listed Price</th>
                        <th className="px-5 py-3">Offer Amount</th>
                        <th className="px-5 py-3">Customer</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Negotiation Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {offersList.map((off: any) => (
                        <tr key={off.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">{off.properties?.title}</td>
                          <td className="px-5 py-4">₹{Number(off.properties?.price).toLocaleString()}</td>
                          <td className="px-5 py-4 font-black text-[#10B981] text-sm">₹{Number(off.offer_amount).toLocaleString()}</td>
                          <td className="px-5 py-4">{off.customer?.full_name || 'Customer'}</td>
                          <td className="px-5 py-4">
                            <Badge variant={off.status === 'accepted' ? 'emerald' : off.status === 'countered' ? 'warning' : 'neutral'}>
                              {off.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right space-x-1.5 whitespace-nowrap">
                            {off.status === 'pending' && (
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <input
                                  type="number"
                                  min="1"
                                  placeholder="Counter ₹"
                                  value={counterInput[off.id] || ''}
                                  onChange={(e) =>
                                    setCounterInput((prev) => ({ ...prev, [off.id]: e.target.value }))
                                  }
                                  className="w-28 px-2 py-1 border border-gray-200 rounded-lg text-xs font-semibold"
                                />
                                <Button
                                  onClick={() => handleOfferAction(off.id, 'counter')}
                                  variant="outline"
                                  size="sm"
                                  className="font-bold text-amber-700 hover:bg-amber-50"
                                >
                                  Counter
                                </Button>
                                <Button
                                  onClick={() => handleOfferAction(off.id, 'accept')}
                                  variant="secondary"
                                  size="sm"
                                  className="font-bold"
                                >
                                  Accept
                                </Button>
                                <Button
                                  onClick={() => handleOfferAction(off.id, 'reject')}
                                  variant="outline"
                                  size="sm"
                                  className="font-bold text-rose-600 hover:bg-rose-50"
                                >
                                  Reject
                                </Button>
                              </div>
                            )}
                            {off.status === 'countered' && off.counter_amount && (
                              <span className="text-[11px] font-bold text-amber-700">
                                Countered: ₹{Number(off.counter_amount).toLocaleString('en-IN')}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-gray-500">No active offers received yet.</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 5: VISITS MANAGEMENT */}
        {activeTab === 'visits' && (
          <div className="space-y-6">
            {/* 3-Hour Owner Buffer Notice */}
            <div className="bg-emerald-50/80 p-4 rounded-2xl border border-emerald-200 text-xs text-gray-700 flex items-start gap-3 shadow-2xs">
              <Clock className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <span className="font-bold text-[#0F2D4A] block">Three-Hour Owner Scheduling Rule Protected:</span>
                <p>
                  To ensure relaxed, comfortable property walkthroughs, all appointments across all your properties have at least a 3-hour buffer between scheduled arrival times. This is an arrival/start scheduling buffer to protect your calendar, not a compulsory visit duration limit.
                </p>
              </div>
            </div>

            {/* Create Slot Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Add Visit Availability Slot</CardTitle>
                <CardDescription className="text-xs">Publish calendar slots when you are available to host property visits</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateSlot} className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs items-end">
                  <div>
                    <label className="font-semibold block mb-1">Select Property</label>
                    <select
                      value={newSlotPropId}
                      onChange={(e) => setNewSlotPropId(e.target.value)}
                      className="w-full p-2 border rounded-lg bg-white"
                      required
                    >
                      <option value="">-- Choose Listing --</option>
                      {listings.map((p) => (
                        <option key={p.id} value={p.id}>{p.title}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">Start Time</label>
                    <input
                      type="datetime-local"
                      value={newSlotStart}
                      onChange={(e) => setNewSlotStart(e.target.value)}
                      className="w-full p-2 border rounded-lg bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">End Time</label>
                    <input
                      type="datetime-local"
                      value={newSlotEnd}
                      onChange={(e) => setNewSlotEnd(e.target.value)}
                      className="w-full p-2 border rounded-lg bg-white"
                      required
                    />
                  </div>
                  <Button type="submit" variant="primary" disabled={isCreatingSlot} className="font-bold">
                    {isCreatingSlot ? 'Saving...' : 'Add Slot'}
                  </Button>
                </form>
                {slotSuccessMsg && (
                  <div className="mt-3 text-xs text-emerald-700 bg-emerald-50 p-2 rounded border border-emerald-200">
                    {slotSuccessMsg}
                  </div>
                )}
                {slotErrorMsg && (
                  <div className="mt-3 text-xs text-rose-700 bg-rose-50 p-2 rounded border border-rose-200">
                    {slotErrorMsg}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Visit Requests Table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Scheduled Property Visits ({visitsList.length})</CardTitle>
                <CardDescription className="text-xs">Conflict-free visit bookings enforced via Interval Overlap Detection</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {visitsList.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-gray-600">
                      <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                        <tr>
                          <th className="px-5 py-3">Property</th>
                          <th className="px-5 py-3">Customer</th>
                          <th className="px-5 py-3">Visit Interval</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {visitsList.map((v: any) => (
                          <tr key={v.id}>
                            <td className="px-5 py-4 font-bold text-[#0F2D4A]">{v.properties?.title}</td>
                            <td className="px-5 py-4">{v.customer?.full_name || 'Customer'}</td>
                            <td className="px-5 py-4 font-medium">
                              {new Date(v.start_time).toLocaleString()} – {new Date(v.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-5 py-4">
                              <Badge variant={v.status === 'confirmed' ? 'emerald' : v.status === 'completed' ? 'neutral' : 'warning'}>
                                {v.status}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-right space-x-1.5 whitespace-nowrap">
                              {v.status === 'pending' && (
                                <>
                                  <Button
                                    onClick={() => handleVisitAction(v.id, 'confirmed')}
                                    variant="secondary"
                                    size="sm"
                                    className="font-bold"
                                  >
                                    Confirm
                                  </Button>
                                  <Button
                                    onClick={() => handleVisitAction(v.id, 'rejected')}
                                    variant="outline"
                                    size="sm"
                                    className="font-bold text-rose-600 hover:bg-rose-50"
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}
                              {v.status === 'confirmed' && (
                                <Button
                                  onClick={() => handleVisitAction(v.id, 'completed')}
                                  variant="outline"
                                  size="sm"
                                  className="font-bold text-emerald-600"
                                >
                                  Mark Completed
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500">No visit requests scheduled yet.</div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB 6: MESSAGES & CUSTOMER INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="space-y-6">
            <ConversationsInbox
              currentUserId={currentUserId || ''}
              userRole="owner"
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-base text-[#0F2D4A]">Received Customer Inquiries ({inquiriesList.length})</CardTitle>
                <CardDescription className="text-xs">Direct inquiries submitted on your property listings</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {inquiriesList.length > 0 ? (
                  <div className="divide-y divide-gray-100 text-xs">
                    {inquiriesList.map((inq: any) => (
                      <div key={inq.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#0F2D4A]">
                              {inq.sender?.full_name || 'Customer'}
                            </span>
                            <span className="text-gray-400">on</span>
                            <Link href={`/property/${inq.property_id}`} className="font-semibold text-[#10B981] hover:underline">
                              {inq.properties?.title || 'Property Listing'}
                            </Link>
                          </div>
                          <p className="text-gray-600">{inq.message}</p>
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {new Date(inq.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-gray-500">No formal customer inquiries received yet.</div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

      </main>

      <Footer />
    </div>
  )
}

export default function OwnerDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB] text-xs text-gray-500">
          Loading Property Owner Portal...
        </div>
      }
    >
      <OwnerDashboardContent />
    </Suspense>
  )
}
