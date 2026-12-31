'use client'

import React, { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import {
  Building2,
  MapPin,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Bed,
  Bath,
  Maximize,
  Sparkles,
  MessageSquare,
  Heart,
  ArrowLeft,
  X,
  Info,
  UserCheck,
  AlertTriangle,
  CalendarCheck,
  DollarSign,
  Users,
  TrendingUp,
  Lock,
  Eye,
  EyeOff,
  ChevronLeft,
  ChevronRight,
  Video,
  Edit3,
  Layers,
  Scale,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { SharePropertyControl } from '@/components/ui/SharePropertyControl'
import { useCompare } from '@/components/providers/CompareProvider'
import {
  computeExplainableWsmMatch,
  type ExplainableMatchResult,
  type MatchSearchPreferences,
} from '@/lib/algorithms/explainableMatch'
import { createClient } from '@/lib/supabase/client'
import { isVideoUrl } from '@/lib/supabase/storage'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'
import type { User } from '@supabase/supabase-js'

const InquiryModal = dynamic(
  () => import('@/components/ui/InquiryModal').then((m) => m.InquiryModal),
  { ssr: false }
)

const FALLBACK_PROPERTY_IMAGE = '/images/property-fallback.svg'

const canOptimizeImage = (url: string) =>
  url.startsWith('/') && !url.endsWith('.svg')

export interface PropertyDetailItem {
  id: string
  title: string
  category: string
  sub_category: string
  listing_type: string
  price: number
  security_deposit?: number | null
  monthly_maintenance?: number | null
  area_sqft: number | null
  carpet_area?: number | null
  bedrooms: number | null
  bathrooms: number | null
  balconies?: number | null
  floor_number?: number | null
  total_floors?: number | null
  furnishing?: string | null
  parking?: string | null
  building_age?: string | null
  landmark?: string | null
  is_negotiable?: boolean
  lease_duration?: string | null
  city: string
  locality?: string
  state: string
  pincode: string
  address: string
  description: string
  verification_stage: string
  raw_verification_stage?: string
  status?: string
  owner_name: string
  owner_id?: string
  amenities: string[]
  images: string[]
  hasRealPhotos?: boolean
  videos: string[]
}

export default function PropertyDetailPage() {
  const router = useRouter()
  const params = useParams()
  const propertyId = (params?.id as string) || 'prop-1'

  const [isInquiryOpen, setIsInquiryOpen] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [activeImageIdx, setActiveImageIdx] = useState(0)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const [failedVideos, setFailedVideos] = useState<Record<string, boolean>>({})

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [userRole, setUserRole] = useState<'customer' | 'owner' | 'admin' | null>(null)
  const [isOwnerOfProperty, setIsOwnerOfProperty] = useState(false)

  // Visit Booking Modal State
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false)
  const [availableSlots, setAvailableSlots] = useState<Array<{ id: string; start_time: string; end_time: string }>>([])
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null)
  const [visitDate, setVisitDate] = useState('')
  const [visitStartTime, setVisitStartTime] = useState('10:00')
  const [visitEndTime, setVisitEndTime] = useState('11:00')
  const [visitNotes, setVisitNotes] = useState('')
  const [isSubmittingVisit, setIsSubmittingVisit] = useState(false)
  const [visitResultMsg, setVisitResultMsg] = useState<{ success: boolean; message: string } | null>(null)

  // Make an Offer Modal State
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false)
  const [offerAmount, setOfferAmount] = useState('')
  const [offerNotes, setOfferNotes] = useState('')
  const [isAnonymousConsented, setIsAnonymousConsented] = useState(true)
  const [isSubmittingOffer, setIsSubmittingOffer] = useState(false)
  const [offerResultMsg, setOfferResultMsg] = useState<{ success: boolean; message: string } | null>(null)

  // Property Interest & Offer Transparency State
  const [transparencyData, setTransparencyData] = useState<{
    enabled: boolean
    interest_count: number
    active_offers_count: number
    highest_active_offer: number | null
    anonymous_offers: Array<{ rank: number; label: string; amount: number }>
  } | null>(null)

  // Similar Properties Recommendations State
  const [similarProps, setSimilarProps] = useState<any[]>([])
  const [wsmBreakdown, setWsmBreakdown] = useState<ExplainableMatchResult | null>(null)
  const compareCtx = useCompare()

  // Report Listing State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [reportReason, setReportReason] = useState('incorrect_info')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSuccess, setReportSuccess] = useState(false)
  const [reportError, setReportError] = useState<string | null>(null)
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  const [isLoadingProperty, setIsLoadingProperty] = useState(true)
  const [propertyNotFound, setPropertyNotFound] = useState(false)
  const [property, setProperty] = useState<PropertyDetailItem>({
    id: propertyId,
    title: '',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 0,
    security_deposit: null,
    monthly_maintenance: null,
    area_sqft: null,
    bedrooms: null,
    bathrooms: null,
    city: '',
    locality: '',
    state: '',
    pincode: '',
    address: '',
    description: '',
    verification_stage: 'Owner-submitted listing',
    owner_name: 'Property Owner',
    amenities: [],
    images: [],
    hasRealPhotos: false,
    videos: [],
  })

  useEffect(() => {
    let isCancelled = false

    async function loadPropertyAndUser() {
      setIsLoadingProperty(true)
      setPropertyNotFound(false)

      // Validate UUID immediately before hitting network
      if (!propertyId || propertyId.length !== 36 || !propertyId.includes('-')) {
        setPropertyNotFound(true)
        setIsLoadingProperty(false)
        return
      }

      try {
        const supabase = createClient()

        // Fire primary property lookup, gallery, auth session, transparency, slots, and similarity in parallel
        const authPromise = supabase.auth.getUser()
        const propPromise = supabase
          .from('properties')
          .select('*, profiles:owner_id(full_name)')
          .eq('id', propertyId)
          .maybeSingle()
        const imgsPromise = supabase
          .from('property_images')
          .select('image_url, is_primary, display_order')
          .eq('property_id', propertyId)
          .order('is_primary', { ascending: false })
          .order('display_order', { ascending: true })
        const transparencyPromise = fetch(`/api/properties/${propertyId}/transparency`).catch(() => null)
        const similarityPromise = fetch(`/api/similarity?property_id=${propertyId}`).catch(() => null)
        const slotsPromise = fetch(`/api/visits?view=slots&property_id=${propertyId}`).catch(() => null)

        const [
          { data: { user } },
          { data: liveProp, error: propErr },
          { data: propImgs },
        ] = await Promise.all([authPromise, propPromise, imgsPromise])

        if (isCancelled) return

        if (propErr || !liveProp) {
          setPropertyNotFound(true)
          setIsLoadingProperty(false)
          return
        }

        if (user) {
          setCurrentUser(user)
          if (liveProp.owner_id === user.id) {
            setIsOwnerOfProperty(true)
          }
        }

        const mediaRows = Array.isArray(propImgs) ? propImgs : []
        const photoRows = mediaRows
          .filter((img: any) => img?.image_url && !isVideoUrl(img.image_url))
          .sort((a: any, b: any) => {
            if (Boolean(a.is_primary) !== Boolean(b.is_primary)) return a.is_primary ? -1 : 1
            return (a.display_order ?? 0) - (b.display_order ?? 0)
          })
        const videoRows = mediaRows
          .filter((img: any) => img?.image_url && isVideoUrl(img.image_url))
          .sort((a: any, b: any) => (a.display_order ?? 0) - (b.display_order ?? 0))

        const realPhotos = photoRows.map((img: any) => img.image_url)
        const realVideos = videoRows.map((vid: any) => vid.image_url)

        setProperty({
          id: liveProp.id,
          title: liveProp.title,
          category: liveProp.category,
          sub_category: liveProp.sub_category,
          listing_type: liveProp.listing_type,
          price: Number(liveProp.price),
          security_deposit:
            liveProp.security_deposit != null && Number(liveProp.security_deposit) > 0
              ? Number(liveProp.security_deposit)
              : null,
          monthly_maintenance:
            liveProp.monthly_maintenance != null && Number(liveProp.monthly_maintenance) > 0
              ? Number(liveProp.monthly_maintenance)
              : null,
          area_sqft:
            typeof liveProp.area_sqft === 'number' && liveProp.area_sqft > 0
              ? liveProp.area_sqft
              : null,
          carpet_area:
            typeof liveProp.carpet_area === 'number' && liveProp.carpet_area > 0
              ? liveProp.carpet_area
              : null,
          bedrooms:
            typeof liveProp.bedrooms === 'number' && liveProp.bedrooms > 0
              ? liveProp.bedrooms
              : null,
          bathrooms:
            typeof liveProp.bathrooms === 'number' && liveProp.bathrooms > 0
              ? liveProp.bathrooms
              : null,
          balconies:
            typeof liveProp.balconies === 'number' && liveProp.balconies > 0
              ? liveProp.balconies
              : null,
          floor_number:
            typeof liveProp.floor_number === 'number' ? liveProp.floor_number : null,
          total_floors:
            typeof liveProp.total_floors === 'number' && liveProp.total_floors > 0
              ? liveProp.total_floors
              : null,
          furnishing: liveProp.furnishing || null,
          parking: liveProp.parking || null,
          building_age: liveProp.building_age || null,
          landmark: liveProp.landmark || null,
          is_negotiable: Boolean(liveProp.is_negotiable),
          lease_duration: liveProp.lease_duration || null,
          city: liveProp.city,
          locality: liveProp.locality || '',
          state: liveProp.state,
          pincode: liveProp.pincode,
          address: liveProp.address,
          description: liveProp.description,
          verification_stage:
            !liveProp.is_demo && liveProp.verification_stage === 'approved'
              ? 'Admin Verified'
              : liveProp.is_demo
              ? 'Listed Property'
              : 'Owner-submitted listing',
          raw_verification_stage: liveProp.is_demo ? 'listed' : liveProp.verification_stage,
          status: liveProp.status,
          owner_name:
            (Array.isArray(liveProp.profiles) ? liveProp.profiles[0]?.full_name : liveProp.profiles?.full_name) ||
            'Property Owner',
          owner_id: liveProp.owner_id,
          amenities: Array.isArray(liveProp.amenities) ? liveProp.amenities : [],
          images:
            realPhotos.length > 0
              ? realPhotos
              : [getCategoryFallbackImage(liveProp.category, liveProp.sub_category)],
          hasRealPhotos: realPhotos.length > 0,
          videos: realVideos,
        })
        setActiveImageIdx(0)

        // Show main property details immediately while secondary metadata resolves
        setIsLoadingProperty(false)

        // Record recently viewed entry (authenticated DB dedup + localStorage fallback for guest continuity)
        if (user) {
          void fetch('/api/recently-viewed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ property_id: liveProp.id }),
          }).catch(() => {})
        } else {
          void supabase
            .from('property_views')
            .insert({ property_id: liveProp.id, viewer_id: null })
            .then(() => {}, () => {})
        }
        try {
          const rawHist = localStorage.getItem('propnexa_recent_views')
          const prevHist = rawHist ? JSON.parse(rawHist) : []
          const nextHist = [
            {
              id: liveProp.id,
              title: liveProp.title,
              category: liveProp.category,
              sub_category: liveProp.sub_category,
              listing_type: liveProp.listing_type,
              price: Number(liveProp.price),
              city: liveProp.city,
              locality: liveProp.locality || '',
              image_url: realPhotos[0] || '',
              viewed_at: new Date().toISOString(),
            },
            ...(Array.isArray(prevHist) ? prevHist.filter((item: any) => item?.id !== liveProp.id) : []),
          ].slice(0, 12)
          localStorage.setItem('propnexa_recent_views', JSON.stringify(nextHist))
        } catch {
          // Ignore storage restrictions
        }

        // Compute Explainable WSM match from active search preferences or saved customer requirements
        const loadedListingObj = {
          id: liveProp.id,
          title: liveProp.title,
          category: liveProp.category,
          sub_category: liveProp.sub_category,
          listing_type: liveProp.listing_type as 'sale' | 'rent' | 'lease',
          price: Number(liveProp.price),
          area_sqft: typeof liveProp.area_sqft === 'number' ? liveProp.area_sqft : null,
          bedrooms: typeof liveProp.bedrooms === 'number' ? liveProp.bedrooms : null,
          bathrooms: typeof liveProp.bathrooms === 'number' ? liveProp.bathrooms : null,
          city: liveProp.city,
          locality: liveProp.locality || '',
          state: liveProp.state || '',
          amenities: Array.isArray(liveProp.amenities) ? liveProp.amenities : [],
          status: liveProp.status,
          is_demo: Boolean(liveProp.is_demo),
        }
        let activePrefs: MatchSearchPreferences | null = compareCtx?.activePreferences || null
        if (!activePrefs) {
          try {
            const rawPrefs = sessionStorage.getItem('propnexa_active_search_prefs')
            if (rawPrefs) activePrefs = JSON.parse(rawPrefs)
          } catch {
            // Ignore
          }
        }
        if (activePrefs) {
          setWsmBreakdown(computeExplainableWsmMatch(loadedListingObj, activePrefs))
        }

        // Resolve profile, favorite status, saved requirements, transparency, and similar listings concurrently
        await Promise.all([
          (async () => {
            if (!user) return
            const [profile, favRes, reqRes] = await Promise.all([
              fetchOwnProfile(supabase, user.id),
              supabase
                .from('saved_properties')
                .select('id')
                .eq('user_id', user.id)
                .eq('property_id', propertyId)
                .maybeSingle(),
              !activePrefs ? fetch('/api/requirements').catch(() => null) : Promise.resolve(null),
            ])
            if (isCancelled) return
            setUserRole(profile?.role || 'customer')
            if (favRes.data) setIsFavorite(true)
            if (!activePrefs && reqRes && reqRes.ok) {
              const reqData = await reqRes.json().catch(() => ({}))
              const savedReq = (reqData.requirements || [])[0]
              if (savedReq) {
                setWsmBreakdown(
                  computeExplainableWsmMatch(loadedListingObj, {
                    category: savedReq.category,
                    sub_category: savedReq.property_type || undefined,
                    listing_type: savedReq.transaction_type,
                    city: savedReq.city,
                    locality: savedReq.locality || undefined,
                    min_price: Number(savedReq.min_budget) || undefined,
                    max_price: Number(savedReq.max_budget) || undefined,
                    flexible_budget: Boolean(savedReq.flexible_budget),
                    bedrooms: Number(savedReq.bedrooms) || undefined,
                    amenities: Array.isArray(savedReq.amenities) ? savedReq.amenities : [],
                  })
                )
              }
            }
          })(),
          (async () => {
            try {
              const tRes = await transparencyPromise
              if (tRes && tRes.ok && !isCancelled) {
                const tData = await tRes.json()
                const raw = tData.transparency || tData
                setTransparencyData({
                  enabled: Boolean(raw.enabled),
                  interest_count: raw.interest_count || 0,
                  active_offers_count: raw.active_offers_count || 0,
                  highest_active_offer: raw.highest_active_offer ?? raw.highest_offer ?? null,
                  anonymous_offers: (raw.anonymous_offers || raw.offers || []).map((o: any, idx: number) => ({
                    rank: o.rank || idx + 1,
                    label: o.label || `Customer ${String.fromCharCode(65 + idx)}`,
                    amount: Number(o.amount || o.offer_amount || 0),
                  })),
                })
              }
            } catch (tErr) {
              console.error('Failed to load transparency:', tErr)
            }
          })(),
          (async () => {
            try {
              const simRes = await similarityPromise
              if (simRes && simRes.ok && !isCancelled) {
                const simData = await simRes.json()
                setSimilarProps(simData.similarProperties || simData.similar_properties || [])
              }
            } catch (simErr) {
              console.error('Failed to load similar properties:', simErr)
            }
          })(),
          (async () => {
            try {
              const sRes = await slotsPromise
              if (sRes && sRes.ok && !isCancelled) {
                const sData = await sRes.json()
                setAvailableSlots(sData.slots || [])
              }
            } catch {
              // Non-blocking
            }
          })(),
        ])
      } catch (err) {
        console.error('Failed to load property details:', err)
        if (!isCancelled) {
          setPropertyNotFound(true)
          setIsLoadingProperty(false)
        }
      }
    }
    loadPropertyAndUser()

    return () => {
      isCancelled = true
    }
  }, [propertyId])

  const handleToggleFavorite = async () => {
    if (!currentUser) {
      router.push(`/login?redirect=/property/${property.id}`)
      return
    }
    const prevFav = isFavorite
    const nextFav = !isFavorite
    setIsFavorite(nextFav)
    try {
      const supabase = createClient()
      if (property.id.length === 36) {
        if (nextFav) {
          const { error } = await supabase
            .from('saved_properties')
            .insert({ user_id: currentUser.id, property_id: property.id })
          if (error) throw error
        } else {
          const { error } = await supabase
            .from('saved_properties')
            .delete()
            .eq('user_id', currentUser.id)
            .eq('property_id', property.id)
          if (error) throw error
        }
      }
    } catch (err) {
      setIsFavorite(prevFav)
      console.error('Failed to toggle favorite:', err)
    }
  }

  // Visit Booking Submit with Interval Overlap Detection
  const handleBookVisit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) {
      router.push(`/login?redirect=/property/${property.id}`)
      return
    }

    if (!visitDate || !visitStartTime || !visitEndTime) return

    setIsSubmittingVisit(true)
    setVisitResultMsg(null)

    try {
      const startDateTime = new Date(`${visitDate}T${visitStartTime}:00`).toISOString()
      const endDateTime = new Date(`${visitDate}T${visitEndTime}:00`).toISOString()

      const res = await fetch('/api/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'book',
          booking: {
            property_id: property.id,
            owner_id: property.owner_id || currentUser.id,
            slot_id: selectedSlotId,
            start_time: startDateTime,
            end_time: endDateTime,
            notes: visitNotes,
          },
        }),
      })

      const data = await res.json()
      if (res.ok) {
        setVisitResultMsg({ success: true, message: 'Visit appointment requested successfully!' })
      } else {
        setVisitResultMsg({ success: false, message: data.error || 'Failed to book visit' })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Visit request failed'
      setVisitResultMsg({ success: false, message: msg })
    } finally {
      setIsSubmittingVisit(false)
    }
  }

  // Offer Submission
  const handleMakeOffer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) {
      router.push(`/login?redirect=/property/${property.id}`)
      return
    }

    const amt = parseFloat(offerAmount)
    if (isNaN(amt) || amt <= 0) return

    setIsSubmittingOffer(true)
    setOfferResultMsg(null)

    try {
      const res = await fetch('/api/offers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_id: property.id,
          owner_id: property.owner_id || currentUser.id,
          offer_amount: amt,
          notes: offerNotes,
          is_anonymous_consented: isAnonymousConsented,
        }),
      })

      const data = await res.json()
      if (res.ok) {
        setOfferResultMsg({ success: true, message: `Offer of ₹${amt.toLocaleString()} submitted to owner.` })
        // Refresh transparency data
        try {
          const tRes = await fetch(`/api/properties/${property.id}/transparency`)
          if (tRes.ok) {
            const tData = await tRes.json()
            const raw = tData.transparency || tData
            setTransparencyData({
              enabled: Boolean(raw.enabled),
              interest_count: raw.interest_count || 0,
              active_offers_count: raw.active_offers_count || 0,
              highest_active_offer: raw.highest_active_offer ?? raw.highest_offer ?? null,
              anonymous_offers: (raw.anonymous_offers || raw.offers || []).map((o: any, idx: number) => ({
                rank: o.rank || idx + 1,
                label: o.label || `Customer ${String.fromCharCode(65 + idx)}`,
                amount: Number(o.amount || o.offer_amount || 0),
              })),
            })
          }
        } catch {
          // non-blocking
        }
      } else {
        setOfferResultMsg({ success: false, message: data.error || 'Failed to submit offer' })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Offer submission failed'
      setOfferResultMsg({ success: false, message: msg })
    } finally {
      setIsSubmittingOffer(false)
    }
  }

  // Report Submission
  const handleReportListing = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) {
      router.push(`/login?redirect=/property/${property.id}`)
      return
    }

    setIsSubmittingReport(true)
    setReportError(null)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_id: property.id,
          reason: reportReason,
          description: reportDetails,
        }),
      })

      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        setReportSuccess(true)
      } else {
        setReportError(data.error || 'Failed to submit listing report. Please try again.')
      }
    } catch (err) {
      console.error('Report submission failed:', err)
      setReportError('Network error submitting report.')
    } finally {
      setIsSubmittingReport(false)
    }
  }

  if (isLoadingProperty) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full space-y-6">
          <div className="h-10 w-64 bg-gray-200 rounded-xl animate-pulse" />
          <div className="h-96 w-full bg-gray-200 rounded-3xl animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 h-64 bg-gray-200 rounded-2xl animate-pulse" />
            <div className="lg:col-span-4 h-64 bg-gray-200 rounded-2xl animate-pulse" />
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  if (propertyNotFound) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-2xl mx-auto px-4 py-20 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 text-[#0F2D4A] flex items-center justify-center">
            <Building2 className="w-8 h-8 text-[#10B981]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F2D4A]">Property Listing Not Available</h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            This property listing does not exist, has been removed, or is not currently published for public viewing.
          </p>
          <Link
            href="/explore"
            className={buttonVariants({ variant: 'primary', size: 'md', className: 'font-bold gap-2' })}
          >
            <ArrowLeft className="w-4 h-4" /> Return to Explore Properties
          </Link>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Navigation Breadcrumb & Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-6">
          <div className="space-y-1.5">
            <div className="flex items-center flex-wrap gap-2">
              <Link href="/explore" className="text-xs text-gray-500 hover:text-[#10B981] flex items-center gap-1 font-semibold mr-2">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore
              </Link>
              <Badge variant={property.raw_verification_stage === 'approved' ? 'mint' : 'neutral'} className="gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> {property.verification_stage}
              </Badge>
              <Badge variant="neutral" className="uppercase text-[10px] tracking-wider font-extrabold">
                {property.category} • {property.sub_category}
              </Badge>
              <Badge variant="emerald" className="uppercase text-[10px]">
                For {property.listing_type}
              </Badge>
              {isOwnerOfProperty && property.status && (
                <Badge variant={property.status === 'published' ? 'emerald' : 'warning'} className="uppercase text-[10px]">
                  Status: {property.status}
                </Badge>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2D4A] tracking-tight">{property.title}</h1>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-gray-400" />
              {[property.address, property.locality, property.city, property.state, property.pincode]
                .filter(Boolean)
                .join(', ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-left md:text-right">
            <div className="mr-2">
              <span className="text-[10px] text-gray-400 block uppercase font-extrabold tracking-wider">Asking Price</span>
              <span className="text-3xl font-extrabold text-[#0F2D4A]">
                ₹ {property.price.toLocaleString('en-IN')}
                {property.listing_type === 'rent' && <span className="text-sm font-normal text-gray-500"> / mo</span>}
                {property.listing_type === 'lease' && <span className="text-sm font-normal text-gray-500"> / yr</span>}
              </span>
            </div>

            <SharePropertyControl
              id={property.id}
              title={property.title}
              price={property.price}
              listingType={property.listing_type}
              city={property.city}
              locality={property.locality}
            />

            {compareCtx && (
              <Button
                type="button"
                variant={compareCtx.isCompared(property.id) ? 'secondary' : 'outline'}
                size="sm"
                onClick={() =>
                  compareCtx.toggleCompare({
                    id: property.id,
                    title: property.title,
                    category: property.category,
                    sub_category: property.sub_category,
                    listing_type: property.listing_type,
                    price: property.price,
                    area_sqft: property.area_sqft,
                    bedrooms: property.bedrooms,
                    bathrooms: property.bathrooms,
                    furnishing: property.furnishing,
                    parking: property.parking,
                    city: property.city,
                    locality: property.locality,
                    state: property.state,
                    amenities: property.amenities,
                    verification_stage: property.raw_verification_stage,
                    image_url: property.hasRealPhotos ? property.images[0] : '',
                  })
                }
                className="font-bold gap-1.5"
              >
                <Layers className="w-4 h-4" />
                {compareCtx.isCompared(property.id) ? 'Added to Compare' : 'Compare'}
              </Button>
            )}

            <button
              onClick={handleToggleFavorite}
              className={`p-3 rounded-2xl border transition-all cursor-pointer ${
                isFavorite ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-white border-gray-200 text-gray-500 hover:bg-slate-50'
              }`}
              title="Save to favorites"
              aria-label="Save to favorites"
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Gallery / Multi-Image Viewer & Walkthrough Videos */}
        {(() => {
          const categoryFallback = getCategoryFallbackImage(property.category, property.sub_category)
          const safeActiveSrc =
            failedImages[property.images[activeImageIdx]]
              ? categoryFallback
              : property.images[activeImageIdx] || categoryFallback

          const highlights: Array<{ label: string; value: string }> = []
          if (property.area_sqft && property.area_sqft > 0) {
            highlights.push({ label: 'Super Area', value: `${property.area_sqft.toLocaleString('en-IN')} Sq.Ft` })
          }
          if (property.carpet_area && property.carpet_area > 0) {
            highlights.push({ label: 'Carpet Area', value: `${property.carpet_area.toLocaleString('en-IN')} Sq.Ft` })
          }
          if (property.bedrooms && property.bedrooms > 0) {
            highlights.push({ label: 'Bedrooms', value: `${property.bedrooms} BHK` })
          }
          if (property.bathrooms && property.bathrooms > 0) {
            highlights.push({ label: 'Bathrooms', value: `${property.bathrooms} Bath${property.bathrooms > 1 ? 's' : ''}` })
          }
          if (property.balconies && property.balconies > 0) {
            highlights.push({ label: 'Balconies', value: String(property.balconies) })
          }
          if (property.furnishing) {
            highlights.push({ label: 'Furnishing', value: property.furnishing.replace(/-/g, ' ') })
          }
          if (property.floor_number != null) {
            highlights.push({
              label: 'Floor',
              value: property.total_floors
                ? `${property.floor_number} of ${property.total_floors}`
                : `Floor ${property.floor_number}`,
            })
          }
          if (property.parking) {
            highlights.push({ label: 'Parking', value: property.parking })
          }
          if (property.building_age) {
            highlights.push({ label: 'Property Age', value: property.building_age })
          }

          return (
            <>
              <div className="space-y-3">
                <div className="h-80 sm:h-[440px] rounded-2xl overflow-hidden bg-slate-100 relative group border border-gray-200">
                  <Image
                    src={safeActiveSrc}
                    alt={property.title}
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 1200px"
                    unoptimized={!canOptimizeImage(safeActiveSrc)}
                    onError={() => {
                      const orig = property.images[activeImageIdx]
                      if (orig) setFailedImages((prev) => ({ ...prev, [orig]: true }))
                    }}
                    className="object-cover transition-all"
                  />
                  {!property.hasRealPhotos && (
                    <span className="absolute bottom-3 left-3 bg-slate-900/75 text-white text-[11px] font-semibold px-3 py-1 rounded-full">
                      No cover photo uploaded by owner (placeholder preview)
                    </span>
                  )}
                  {property.images.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Previous photo"
                        onClick={() =>
                          setActiveImageIdx((prev) => (prev - 1 + property.images.length) % property.images.length)
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/85 hover:bg-white text-[#0F2D4A] shadow-md cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next photo"
                        onClick={() => setActiveImageIdx((prev) => (prev + 1) % property.images.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/85 hover:bg-white text-[#0F2D4A] shadow-md cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <span className="absolute bottom-3 right-3 bg-slate-900/75 text-white text-xs font-bold px-3 py-1 rounded-full">
                        {activeImageIdx + 1} / {property.images.length}
                      </span>
                    </>
                  )}
                </div>

                {property.images.length > 1 && (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                    {property.images.map((img: string, idx: number) => {
                      const thumbSrc = failedImages[img] ? categoryFallback : img
                      return (
                        <button
                          key={`${img}-${idx}`}
                          type="button"
                          onClick={() => setActiveImageIdx(idx)}
                          className={`relative aspect-video rounded-xl overflow-hidden bg-slate-100 border-2 transition-all cursor-pointer ${
                            activeImageIdx === idx
                              ? 'border-[#10B981] ring-2 ring-[#10B981]/30'
                              : 'border-transparent opacity-80 hover:opacity-100'
                          }`}
                        >
                          <Image
                            src={thumbSrc}
                            alt={`${property.title} photo ${idx + 1}`}
                            fill
                            loading="lazy"
                            sizes="(max-width: 640px) 33vw, 180px"
                            unoptimized={!canOptimizeImage(thumbSrc)}
                            onError={() => setFailedImages((prev) => ({ ...prev, [img]: true }))}
                            className="object-cover"
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Walkthrough Videos Section (shown only when owner uploaded videos) */}
              {property.videos.length > 0 && (
                <Card className="border-gray-200 shadow-xs">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                      <Video className="w-5 h-5 text-[#10B981]" /> Walkthrough Videos ({property.videos.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {property.videos.map((vidUrl, idx) =>
                        failedVideos[vidUrl] ? (
                          <div
                            key={`vid-err-${idx}`}
                            className="p-6 rounded-2xl bg-slate-50 border border-gray-200 text-xs text-gray-500 text-center"
                          >
                            Walkthrough video #{idx + 1} is currently unavailable.
                          </div>
                        ) : (
                          <div key={`vid-${idx}`} className="rounded-2xl overflow-hidden bg-slate-900 border border-gray-200">
                            <video
                              src={vidUrl}
                              controls
                              preload="metadata"
                              onError={() => setFailedVideos((prev) => ({ ...prev, [vidUrl]: true }))}
                              className="w-full max-h-72 object-contain bg-black"
                            />
                          </div>
                        )
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Main Details & Sidebar */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                {/* Main Info */}
                <div className="lg:col-span-8 space-y-6">
                  {/* Highlights Grid (strictly only owner-provided specs) */}
                  {highlights.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-xs">
                      {highlights.map((h) => (
                        <div key={h.label} className="p-1">
                          <span className="text-[11px] text-gray-400 block font-semibold uppercase">{h.label}</span>
                          <span className="text-sm sm:text-base font-extrabold text-[#0F2D4A] capitalize mt-0.5 block">
                            {h.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Description & Owner-Supplied Terms */}
                  <Card>
                    <CardHeader>
                      <CardTitle>Property Overview &amp; Details</CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed space-y-4">
                      <p className="whitespace-pre-line">{property.description}</p>
                      {(property.security_deposit ||
                        property.monthly_maintenance ||
                        property.lease_duration ||
                        property.landmark ||
                        property.is_negotiable) && (
                        <div className="pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                          {property.security_deposit && (
                            <div className="bg-slate-50 p-2.5 rounded-lg">
                              <span className="text-gray-400 font-semibold block">Security Deposit</span>
                              <span className="font-bold text-[#0F2D4A]">
                                ₹ {property.security_deposit.toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          {property.monthly_maintenance && (
                            <div className="bg-slate-50 p-2.5 rounded-lg">
                              <span className="text-gray-400 font-semibold block">Monthly Maintenance</span>
                              <span className="font-bold text-[#0F2D4A]">
                                ₹ {property.monthly_maintenance.toLocaleString('en-IN')}
                              </span>
                            </div>
                          )}
                          {property.lease_duration && (
                            <div className="bg-slate-50 p-2.5 rounded-lg">
                              <span className="text-gray-400 font-semibold block">Lease Tenure</span>
                              <span className="font-bold text-[#0F2D4A]">{property.lease_duration}</span>
                            </div>
                          )}
                          {property.landmark && (
                            <div className="bg-slate-50 p-2.5 rounded-lg">
                              <span className="text-gray-400 font-semibold block">Landmark</span>
                              <span className="font-bold text-[#0F2D4A]">{property.landmark}</span>
                            </div>
                          )}
                          {property.is_negotiable && (
                            <div className="bg-emerald-50 p-2.5 rounded-lg text-emerald-800 font-bold">
                              Price is open to negotiation
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Amenities (rendered ONLY when owner selected amenities) */}
                  {property.amenities.length > 0 && (
                    <Card>
                      <CardHeader>
                        <CardTitle>Amenities &amp; Facilities</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                          {property.amenities.map((item: string, idx: number) => (
                            <div key={idx} className="flex items-center gap-2 bg-gray-50 p-2.5 rounded-lg text-gray-700 font-medium">
                              <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> {item}
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

            {/* EXPLAINABLE WSM PROPERTY RECOMMENDATION BREAKDOWN */}
            <Card className="border-emerald-200/80 shadow-xs overflow-hidden">
              <CardHeader className="bg-emerald-50/60 border-b border-emerald-100 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <Scale className="w-5 h-5 text-[#10B981]" /> Explainable WSM Match Analysis
                  </CardTitle>
                  {wsmBreakdown?.hasMeaningfulPreferences && wsmBreakdown.isStrictFilterMatch && (
                    <Badge variant="mint" className="text-xs font-extrabold">
                      {wsmBreakdown.score}% Match
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  Weighted Sum Model weights: Location (30%), Budget (30%), Property Type (15%), Bedrooms (15%), Amenities (10%).
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {wsmBreakdown?.hasMeaningfulPreferences ? (
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-[#0F2D4A] bg-slate-50 border border-gray-200 rounded-xl p-3">
                      {wsmBreakdown.explanation}
                    </p>
                    <div className="space-y-2.5">
                      {wsmBreakdown.contributions.map((c) => {
                        const barWidth = Math.min(100, Math.max(0, c.percentScore))
                        return (
                          <div key={c.key} className="space-y-1 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0F2D4A]">{c.label}</span>
                              <span className="font-extrabold text-[#10B981]">
                                {c.earnedPoints}/{c.maxPoints} ({c.percentScore}%)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  c.status === 'matched'
                                    ? 'bg-[#10B981]'
                                    : c.status === 'partial'
                                    ? 'bg-amber-400'
                                    : 'bg-rose-400'
                                }`}
                                style={{ width: `${barWidth}%` }}
                              />
                            </div>
                            <p className="text-[11px] text-gray-500">{c.detail}</p>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-gray-600">
                    <p>
                      Search in Explore Properties or save preferences in Find My Ideal Property to see an explainable point-by-point WSM score for this listing.
                    </p>
                    <Link
                      href="/explore?mode=wizard"
                      className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold shrink-0' })}
                    >
                      Set Search Preferences
                    </Link>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* PROPERTY INTEREST & OFFER TRANSPARENCY CARD */}
            <Card className="border-gray-200 shadow-xs overflow-hidden">
              <CardHeader className="bg-slate-50 border-b border-gray-100 pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-[#10B981]" /> Property Interest & Offer Transparency
                  </CardTitle>
                  {transparencyData?.enabled ? (
                    <Badge variant="emerald" className="gap-1 text-[10px]">
                      <Eye className="w-3 h-3" /> Live & Anonymous
                    </Badge>
                  ) : (
                    <Badge variant="neutral" className="gap-1 text-[10px]">
                      <Lock className="w-3 h-3 text-gray-400" /> Private
                    </Badge>
                  )}
                </div>
                <CardDescription className="text-xs">
                  {transparencyData?.enabled
                    ? 'Real-time seeker interest and verified anonymous active offers for fair price discovery.'
                    : 'The property owner has chosen to keep customer offers and inquiries private for this listing.'}
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {transparencyData?.enabled ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100 text-center">
                        <span className="text-[11px] text-emerald-800 font-bold uppercase tracking-wider block">Interested Customers</span>
                        <span className="text-2xl font-black text-[#0F2D4A] mt-0.5 flex items-center justify-center gap-1.5">
                          <Users className="w-5 h-5 text-[#10B981]" /> {transparencyData.interest_count}
                        </span>
                        <span className="text-[10px] text-gray-500">Verified Seekers</span>
                      </div>

                      <div className="bg-blue-50/60 p-3.5 rounded-2xl border border-blue-100 text-center">
                        <span className="text-[11px] text-blue-800 font-bold uppercase tracking-wider block">Active Offers</span>
                        <span className="text-2xl font-black text-[#0F2D4A] mt-0.5 flex items-center justify-center gap-1.5">
                          <DollarSign className="w-5 h-5 text-blue-600" /> {transparencyData.active_offers_count}
                        </span>
                        <span className="text-[10px] text-gray-500">Under Review</span>
                      </div>

                      <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-200 text-center">
                        <span className="text-[11px] text-amber-900 font-bold uppercase tracking-wider block">Highest Active Offer</span>
                        <span className="text-2xl font-black text-[#0F2D4A] mt-0.5 block">
                          {transparencyData.highest_active_offer
                            ? `₹${transparencyData.highest_active_offer.toLocaleString('en-IN')}`
                            : '—'}
                        </span>
                        <span className="text-[10px] text-amber-700 font-medium">
                          {transparencyData.highest_active_offer ? 'Leading Offer' : 'No Offers Yet'}
                        </span>
                      </div>
                    </div>

                    {/* Private Active Offers List (Sorted Descending) */}
                    {transparencyData.anonymous_offers && transparencyData.anonymous_offers.length > 0 ? (
                      <div className="space-y-2 pt-2 border-t border-gray-100">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0F2D4A] block">
                            Active Private Offers (Highest to Lowest):
                          </span>
                          <span className="text-[10px] text-gray-400">
                            Consented anonymous display
                          </span>
                        </div>
                        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                          {transparencyData.anonymous_offers.map((offer) => (
                            <div
                              key={offer.rank}
                              className={`flex items-center justify-between p-2.5 rounded-xl border text-xs font-semibold ${
                                offer.rank === 1
                                  ? 'bg-amber-50/70 border-amber-300 text-amber-950 font-bold'
                                  : 'bg-gray-50 border-gray-200 text-gray-700'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span className="w-5 h-5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black flex items-center justify-center">
                                  #{offer.rank}
                                </span>
                                <span>{offer.label}</span>
                                {offer.rank === 1 && (
                                  <Badge variant="warning" className="text-[9px] py-0 px-1.5">
                                    Highest Active
                                  </Badge>
                                )}
                              </div>
                              <span className="font-extrabold text-[#0F2D4A]">
                                ₹{offer.amount.toLocaleString('en-IN')}
                              </span>
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] text-gray-400 italic">
                          Notice: Offer amounts are shown anonymously with customer consent. Accepted offers are agreements in principle and not legally binding contracts. Withdrawn and rejected offers are excluded.
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-500 italic text-center py-2">
                        No public offers placed yet. Be the first to submit a proposal!
                      </p>
                    )}
                  </>
                ) : (
                  <div className="p-4 bg-slate-50 border border-gray-200 rounded-2xl text-center space-y-1">
                    <Lock className="w-6 h-6 text-gray-400 mx-auto" />
                    <h4 className="text-xs font-bold text-[#0F2D4A]">Offers & Inquiries Kept Private</h4>
                    <p className="text-[11px] text-gray-500 max-w-md mx-auto">
                      The property owner has chosen to keep customer offers and inquiries private for this listing. You can still submit an offer or chat directly with the owner.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Neutral Platform Notice */}
            <div className="bg-slate-50 p-4 rounded-xl border border-gray-200 text-xs text-gray-600 space-y-1">
              <div className="font-bold text-[#0F2D4A] flex items-center gap-1.5">
                <Info className="w-4 h-4 text-[#10B981]" /> Listing Information Notice:
              </div>
              <p>
                Property information is submitted directly by the owner. PropNexa provides algorithmic matching scores and does not guarantee ownership, document authenticity, or legal validity. Customers and buyers should conduct independent due diligence.
              </p>
            </div>

          </div>

          {/* Sidebar CTA */}
          <div className="lg:col-span-4 space-y-6">
            
            {isOwnerOfProperty ? (
              <Card className="border-[#10B981]/50 shadow-lg bg-white">
                <CardHeader className="bg-[#0F2D4A] text-white rounded-t-xl">
                  <CardTitle className="text-white text-base">Your Property Listing</CardTitle>
                  <CardDescription className="text-slate-300 text-xs">
                    You are viewing your own listed property.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pt-4 text-xs">
                  <Link
                    href={`/owner/create-listing?edit=${property.id}`}
                    className={buttonVariants({ variant: 'secondary', size: 'lg', className: 'w-full font-bold gap-1.5' })}
                  >
                    <Edit3 className="w-4 h-4" /> Edit This Listing
                  </Link>
                  <Link
                    href="/owner?tab=listings"
                    className={buttonVariants({ variant: 'outline', size: 'lg', className: 'w-full font-bold' })}
                  >
                    Open Owner Dashboard
                  </Link>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-[#10B981]/40 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0F2D4A] to-[#1A4974] text-white rounded-t-xl">
                  <CardTitle className="text-white text-base">Take Action on this Property</CardTitle>
                  <CardDescription className="text-slate-300 text-xs">
                    Listed by: {property.owner_name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  {/* Schedule Visit Button */}
                  <Button
                    onClick={() => {
                      setVisitResultMsg(null)
                      setIsVisitModalOpen(true)
                    }}
                    variant="primary"
                    size="lg"
                    className="w-full font-bold gap-2"
                  >
                    <CalendarCheck className="w-4 h-4" /> Schedule Conflict-Free Visit
                  </Button>

                  {/* Make an Offer Button */}
                  <Button
                    onClick={() => {
                      setOfferResultMsg(null)
                      setIsOfferModalOpen(true)
                    }}
                    variant="secondary"
                    size="lg"
                    className="w-full font-bold gap-2"
                  >
                    <DollarSign className="w-4 h-4" /> Make an Offer / Counteroffer
                  </Button>

                  {/* Formal Inquiry Button */}
                  <Button
                    onClick={() => setIsInquiryOpen(true)}
                    variant="outline"
                    size="md"
                    className="w-full font-bold gap-2 border-[#10B981]/50 text-[#0F2D4A] hover:bg-[#10B981]/10 shadow-xs"
                  >
                    <MessageSquare className="w-4 h-4 text-[#10B981]" /> Send Formal Inquiry
                  </Button>

                  {/* Report Listing Link */}
                  <button
                    onClick={() => {
                      setReportSuccess(false)
                      setReportDetails('')
                      setIsReportModalOpen(true)
                    }}
                    className="w-full text-center text-xs text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1.5 pt-2 font-medium cursor-pointer"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> Report Incorrect Listing
                  </button>
                </CardContent>
              </Card>
            )}

          </div>

        </div>
            </>
          )
        })()}

        {/* Similar Properties Recommendation Rail */}
        {similarProps.length > 0 && (
          <div className="space-y-4 pt-6 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-extrabold text-[#0F2D4A] flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#10B981]" /> Similar Properties You May Like
                </h2>
                <p className="text-xs text-gray-500">
                  Ranked using Weighted Attribute Similarity and Jaccard similarity index across price, location, bedrooms, and amenities.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {similarProps.map((sim: any) => (
                <Card key={sim.id} className="overflow-hidden hover:shadow-md transition-all flex flex-col justify-between">
                  <div className="h-40 bg-slate-100 relative">
                    <Image
                      src={sim.image_url || getCategoryFallbackImage(sim.category, sim.sub_category)}
                      alt={sim.title}
                      fill
                      loading="lazy"
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      unoptimized={!canOptimizeImage(sim.image_url || getCategoryFallbackImage(sim.category, sim.sub_category))}
                      className="object-cover"
                    />
                    <div className="absolute top-2 right-2 bg-[#0F2D4A]/90 text-[#10B981] font-black text-[11px] px-2 py-0.5 rounded-full shadow-sm">
                      {Math.round(sim.similarityScore ?? (sim.similarity_score ? sim.similarity_score * 100 : 0))}% Match
                    </div>
                  </div>
                  <CardContent className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <Badge variant="neutral" className="text-[10px] uppercase font-bold">
                        {sim.city} • {sim.sub_category || sim.category}
                      </Badge>
                      <h3 className="font-bold text-[#0F2D4A] text-sm line-clamp-1">{sim.title}</h3>
                      <div className="text-xs text-gray-500">
                        {[
                          sim.bedrooms && sim.bedrooms > 0 ? `${sim.bedrooms} BHK` : null,
                          sim.area_sqft && sim.area_sqft > 0 ? `${sim.area_sqft} Sq.Ft` : null,
                        ]
                          .filter(Boolean)
                          .join(' • ') || sim.city}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                      <span className="font-extrabold text-[#0F2D4A] text-sm">
                        ₹{Number(sim.price).toLocaleString('en-IN')}
                      </span>
                      <Link
                        href={`/property/${sim.id}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm', className: 'font-bold text-xs py-1 px-2.5' })}
                      >
                        View
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* VISIT BOOKING MODAL */}
        {isVisitModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <CalendarCheck className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-base">Schedule Property Visit</h3>
                </div>
                <button onClick={() => setIsVisitModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {visitResultMsg ? (
                <div className={`p-4 rounded-xl space-y-2 text-center ${visitResultMsg.success ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                  <p className="font-bold">{visitResultMsg.message}</p>
                  <Button variant="outline" size="sm" onClick={() => setIsVisitModalOpen(false)}>
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleBookVisit} className="space-y-4">
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl space-y-1 text-blue-950">
                    <span className="font-bold block">3-Hour Owner Scheduling Window</span>
                    <p className="text-[11px] text-blue-800">
                      Appointments for the same owner must have at least 3 hours between start times. (e.g. A 10:00 AM visit reserves the slot until 1:00 PM so visits are never rushed).
                    </p>
                  </div>

                  {availableSlots.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="font-semibold block text-[#0F2D4A]">
                        Owner-Published Available Slots (click to pre-fill):
                      </span>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {availableSlots.map((slot) => {
                          const start = new Date(slot.start_time)
                          const end = new Date(slot.end_time)
                          const pad = (n: number) => String(n).padStart(2, '0')
                          const dStr = `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`
                          const sStr = `${pad(start.getHours())}:${pad(start.getMinutes())}`
                          const eStr = `${pad(end.getHours())}:${pad(end.getMinutes())}`
                          const active = selectedSlotId === slot.id
                          return (
                            <button
                              key={slot.id}
                              type="button"
                              onClick={() => {
                                setSelectedSlotId(slot.id)
                                setVisitDate(dStr)
                                setVisitStartTime(sStr)
                                setVisitEndTime(eStr)
                              }}
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                active
                                  ? 'bg-[#10B981] text-white border-[#10B981]'
                                  : 'bg-slate-50 text-gray-700 border-gray-200 hover:bg-emerald-50'
                              }`}
                            >
                              {start.toLocaleDateString()} {sStr}–{eStr}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="font-semibold block mb-1">Visit Date</label>
                    <input
                      type="date"
                      value={visitDate}
                      onChange={(e) => {
                        setSelectedSlotId(null)
                        setVisitDate(e.target.value)
                      }}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full p-2 border rounded-lg"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1">Start Time</label>
                      <input
                        type="time"
                        value={visitStartTime}
                        onChange={(e) => setVisitStartTime(e.target.value)}
                        className="w-full p-2 border rounded-lg"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1">End Time</label>
                      <input
                        type="time"
                        value={visitEndTime}
                        onChange={(e) => setVisitEndTime(e.target.value)}
                        className="w-full p-2 border rounded-lg"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1">Special Notes (Optional)</label>
                    <textarea
                      rows={2}
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      placeholder="e.g. Bringing my spouse for evaluation"
                      className="w-full p-2 border rounded-lg"
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" type="button" onClick={() => setIsVisitModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button variant="primary" type="submit" disabled={isSubmittingVisit} className="font-bold">
                      {isSubmittingVisit ? 'Verifying Availability...' : 'Confirm Reservation'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* MAKE AN OFFER MODAL */}
        {isOfferModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-base">Submit Purchase / Rent Offer</h3>
                </div>
                <button onClick={() => setIsOfferModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {offerResultMsg ? (
                <div className={`p-4 rounded-xl space-y-2 text-center ${offerResultMsg.success ? 'bg-emerald-50 text-emerald-900 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                  <p className="font-bold">{offerResultMsg.message}</p>
                  <Button variant="outline" size="sm" onClick={() => setIsOfferModalOpen(false)}>
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleMakeOffer} className="space-y-4">
                  <p className="text-gray-600">
                    Asking price: <strong>₹{property.price.toLocaleString('en-IN')}</strong>. Submit your proposed amount. Notice: An accepted offer is an agreement in principle and does not constitute a legal contract.
                  </p>

                  <div>
                    <label className="font-semibold block mb-1">Your Offer Amount (₹)</label>
                    <input
                      type="number"
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(e.target.value)}
                      placeholder={`e.g. ${Math.round(property.price * 0.95)}`}
                      className="w-full p-2.5 border rounded-lg font-bold"
                      required
                    />
                  </div>

                  <div>
                    <label className="font-semibold block mb-1">Message to Owner (Optional)</label>
                    <textarea
                      rows={2}
                      value={offerNotes}
                      onChange={(e) => setOfferNotes(e.target.value)}
                      placeholder="e.g. Willing to close immediately with all-cash token."
                      className="w-full p-2 border rounded-lg"
                    />
                  </div>

                  {/* Customer Consent for Public Offer Transparency */}
                  <div className="bg-slate-50 p-3 rounded-xl border border-gray-200 space-y-2">
                    <span className="font-bold text-[#0F2D4A] block">Offer Transparency Preference</span>
                    <p className="text-[11px] text-gray-500">
                      When enabled, your offer amount helps other seekers understand market pricing. Your name, email, phone, and private message are NEVER made public.
                    </p>
                    <div className="space-y-1.5 pt-1">
                      <label className="flex items-start gap-2 cursor-pointer font-medium text-gray-700">
                        <input
                          type="radio"
                          name="offerConsent"
                          checked={isAnonymousConsented}
                          onChange={() => setIsAnonymousConsented(true)}
                          className="mt-0.5 text-[#10B981] focus:ring-[#10B981]"
                        />
                        <span>Allow my offer amount to be displayed anonymously to other seekers</span>
                      </label>
                      <label className="flex items-start gap-2 cursor-pointer font-medium text-gray-700">
                        <input
                          type="radio"
                          name="offerConsent"
                          checked={!isAnonymousConsented}
                          onChange={() => setIsAnonymousConsented(false)}
                          className="mt-0.5 text-[#10B981] focus:ring-[#10B981]"
                        />
                        <span>Keep my offer amount completely private to the owner only</span>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" type="button" onClick={() => setIsOfferModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button variant="primary" type="submit" disabled={isSubmittingOffer} className="font-bold">
                      {isSubmittingOffer ? 'Submitting...' : 'Send Offer to Owner'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* REPORT LISTING MODAL */}
        {isReportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="w-5 h-5" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-base">Report Property Listing</h3>
                </div>
                <button onClick={() => setIsReportModalOpen(false)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {reportSuccess ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-[#10B981] mx-auto" />
                  <h4 className="font-bold text-[#0F2D4A] text-sm">Report Submitted for Moderation</h4>
                  <p className="text-xs text-gray-600">
                    Thank you. Our administration team will review this listing promptly. Notice: A user report is an allegation for review.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => setIsReportModalOpen(false)}>
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleReportListing} className="space-y-4">
                  <p className="text-gray-600">
                    If this listing contains inaccurate pricing, unavailable property, inappropriate content, or duplicate details, please notify moderation.
                  </p>

                  <div>
                    <label className="font-semibold block mb-1">Reason for Report</label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full p-2 border rounded-lg bg-white"
                    >
                      <option value="incorrect_info">Incorrect Information / Photos</option>
                      <option value="unavailable_property">Property Unavailable / Already Taken</option>
                      <option value="duplicate_listing">Duplicate Listing</option>
                      <option value="inappropriate_content">Inappropriate Content</option>
                      <option value="fraud_concern">Fraud / Scam Concern</option>
                      <option value="other">Other Concern</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1">Details & Description (At least 10 chars)</label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Please specify why this listing should be reviewed..."
                      className="w-full p-2 border rounded-lg"
                      required
                    />
                  </div>

                  {reportError && (
                    <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-rose-700 font-semibold">
                      {reportError}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <Button variant="outline" type="button" onClick={() => setIsReportModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      type="submit"
                      disabled={isSubmittingReport || reportDetails.trim().length < 10}
                      className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                    >
                      {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* FORMAL INQUIRY MODAL */}
        {isInquiryOpen && (
          <InquiryModal
            isOpen={isInquiryOpen}
            onClose={() => setIsInquiryOpen(false)}
            propertyId={property.id}
            propertyTitle={property.title}
            ownerName={property.owner_name}
          />
        )}

      </main>

      <Footer />
    </div>
  )
}
