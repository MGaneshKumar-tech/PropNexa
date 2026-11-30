'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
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
  EyeOff
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { PropertyChatModal } from '@/components/ui/PropertyChatModal'
import { createClient } from '@/lib/supabase/client'
import type { User } from '@supabase/supabase-js'

export interface PropertyDetailItem {
  id: string
  title: string
  category: string
  sub_category: string
  listing_type: string
  price: number
  security_deposit?: number
  area_sqft: number
  bedrooms: number
  bathrooms: number
  city: string
  locality?: string
  state: string
  pincode: string
  address: string
  description: string
  verification_stage: string
  owner_name: string
  owner_id?: string
  amenities: string[]
  images: string[]
}

export default function PropertyDetailPage() {
  const params = useParams()
  const propertyId = (params?.id as string) || 'prop-1'

  const [isInquiryOpen, setIsInquiryOpen] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [activeImageIdx, setActiveImageIdx] = useState(0)

  const [currentUser, setCurrentUser] = useState<User | null>(null)
  const [userRole, setUserRole] = useState<'customer' | 'owner' | 'admin' | null>(null)
  const [isOwnerOfProperty, setIsOwnerOfProperty] = useState(false)

  // Visit Booking Modal State
  const [isVisitModalOpen, setIsVisitModalOpen] = useState(false)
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

  // Report Listing State
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [reportReason, setReportReason] = useState('incorrect_info')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSuccess, setReportSuccess] = useState(false)
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  const [property, setProperty] = useState<PropertyDetailItem>({
    id: propertyId,
    title: 'Modern 3BHK Apartment with Sea View',
    category: 'Residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    price: 45000,
    security_deposit: 150000,
    area_sqft: 1850,
    bedrooms: 3,
    bathrooms: 3,
    city: 'Chennai',
    locality: 'Adyar',
    state: 'Tamil Nadu',
    pincode: '600020',
    address: 'Gandhi Nagar, Adyar, Chennai, Tamil Nadu',
    description: 'Beautifully designed 3 BHK apartment in Adyar, Chennai with sea views, power backup, covered car parking, and modular kitchen fittings.',
    verification_stage: 'Owner-submitted listing',
    owner_name: 'Dr. R. Sundaram (Owner)',
    amenities: ['Power Backup', 'Covered Car Parking', 'Security Guard', 'Modular Kitchen', 'Sea View Balcony', 'Elevator'],
    images: [
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
    ],
  })

  useEffect(() => {
    async function loadPropertyAndUser() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (user) {
          setCurrentUser(user)
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single()

          const resolvedRole = (profile?.role as 'customer' | 'owner' | 'admin') || 'customer'
          setUserRole(resolvedRole)
        }

        // Live Supabase lookup if propertyId is a valid UUID
        if (propertyId && propertyId.length === 36 && propertyId.includes('-')) {
          const { data: liveProp } = await supabase
            .from('properties')
            .select('*, profiles:owner_id(full_name)')
            .eq('id', propertyId)
            .maybeSingle()

          if (liveProp) {
            // Check if current user is the owner
            if (user && liveProp.owner_id === user.id) {
              setIsOwnerOfProperty(true)
            }

            // Fetch property images
            const { data: propImgs } = await supabase
              .from('property_images')
              .select('image_url')
              .eq('property_id', propertyId)
              .order('display_order', { ascending: true })

            const realImages = (propImgs && propImgs.length > 0)
              ? propImgs.map((img: any) => img.image_url)
              : [
                  'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
                  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
                ]

            setProperty({
              id: liveProp.id,
              title: liveProp.title,
              category: liveProp.category,
              sub_category: liveProp.sub_category,
              listing_type: liveProp.listing_type,
              price: Number(liveProp.price),
              security_deposit: Number(liveProp.security_deposit || 0),
              area_sqft: liveProp.area_sqft,
              bedrooms: liveProp.bedrooms || 0,
              bathrooms: liveProp.bathrooms || 0,
              city: liveProp.city,
              locality: liveProp.locality || '',
              state: liveProp.state,
              pincode: liveProp.pincode,
              address: liveProp.address,
              description: liveProp.description,
              verification_stage: 'Owner-submitted listing',
              owner_name: liveProp.profiles?.full_name || 'Property Owner',
              owner_id: liveProp.owner_id,
              amenities: Array.isArray(liveProp.amenities) ? liveProp.amenities : ['Power Backup', 'Security Guard'],
              images: realImages,
            })

            // Record property view in database
            await supabase.from('property_views').insert({
              property_id: liveProp.id,
              viewer_id: user?.id || null,
            })
          }

          // Check favorite persistence
          if (user) {
            const { data: fav } = await supabase
              .from('saved_properties')
              .select('id')
              .eq('user_id', user.id)
              .eq('property_id', propertyId)
              .maybeSingle()
            if (fav) setIsFavorite(true)
          }
        }

        // Fetch Transparency Data
        try {
          const tRes = await fetch(`/api/properties/${propertyId}/transparency`)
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
        } catch (tErr) {
          console.error('Failed to load transparency:', tErr)
        }

        // Fetch Similar Properties
        try {
          const simRes = await fetch(`/api/similarity?property_id=${propertyId}`)
          if (simRes.ok) {
            const simData = await simRes.json()
            setSimilarProps(simData.similarProperties || simData.similar_properties || [])
          }
        } catch (simErr) {
          console.error('Failed to load similar properties:', simErr)
        }
      } catch (err) {
        console.error('Failed to load property details:', err)
      }
    }
    loadPropertyAndUser()
  }, [propertyId])

  const handleToggleFavorite = async () => {
    const nextFav = !isFavorite
    setIsFavorite(nextFav)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user && property.id.length === 36) {
        if (nextFav) {
          await supabase.from('saved_properties').insert({ user_id: user.id, property_id: property.id })
        } else {
          await supabase.from('saved_properties').delete().eq('user_id', user.id).eq('property_id', property.id)
        }
      }
    } catch (err) {
      console.error('Failed to toggle favorite:', err)
    }
  }

  // Visit Booking Submit with Interval Overlap Detection
  const handleBookVisit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUser) {
      window.location.href = `/login?redirect=/property/${property.id}`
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
      window.location.href = `/login?redirect=/property/${property.id}`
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
      window.location.href = `/login?redirect=/property/${property.id}`
      return
    }

    setIsSubmittingReport(true)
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

      if (res.ok) {
        setReportSuccess(true)
      }
    } catch (err) {
      console.error('Report submission failed:', err)
    } finally {
      setIsSubmittingReport(false)
    }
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
              <Badge variant="mint" className="gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> Owner-submitted listing
              </Badge>
              <Badge variant="neutral" className="uppercase text-[10px] tracking-wider font-extrabold">
                {property.category} • {property.sub_category}
              </Badge>
              <Badge variant="emerald" className="uppercase text-[10px]">
                For {property.listing_type}
              </Badge>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F2D4A] tracking-tight">{property.title}</h1>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-gray-400" /> {property.address}
            </p>
          </div>

          <div className="flex items-center gap-3 text-left md:text-right">
            <div>
              <span className="text-[10px] text-gray-400 block uppercase font-extrabold tracking-wider">Asking Price</span>
              <span className="text-3xl font-extrabold text-[#0F2D4A]">
                ₹ {property.price.toLocaleString('en-IN')}
                {property.listing_type === 'rent' && <span className="text-sm font-normal text-gray-500"> / mo</span>}
                {property.listing_type === 'lease' && <span className="text-sm font-normal text-gray-500"> / yr</span>}
              </span>
            </div>

            <button
              onClick={handleToggleFavorite}
              className={`p-3 rounded-2xl border transition-all ${
                isFavorite ? 'bg-rose-50 border-rose-200 text-rose-600' : 'bg-white border-gray-200 text-gray-500 hover:bg-slate-50'
              }`}
              title="Save to favorites"
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        {/* Gallery / Image Viewer */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 h-80 sm:h-96 rounded-2xl overflow-hidden bg-slate-100 relative group">
            <img src={property.images[activeImageIdx]} alt={property.title} className="w-full h-full object-cover transition-all" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-4 h-80 sm:h-96">
            {property.images.map((img: string, idx: number) => (
              <button
                key={idx}
                onClick={() => setActiveImageIdx(idx)}
                className={`h-full rounded-2xl overflow-hidden bg-slate-100 border-2 transition-all ${
                  activeImageIdx === idx ? 'border-[#10B981] scale-[0.98]' : 'border-transparent opacity-80 hover:opacity-100'
                }`}
              >
                <img src={img} alt="Gallery thumbnail" className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        </div>

        {/* Main Details & Sidebar */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Main Info */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Highlights Grid */}
            <div className="grid grid-cols-3 gap-4 bg-white p-4 rounded-2xl border border-gray-200 text-center shadow-xs">
              <div>
                <span className="text-xs text-gray-400 block font-semibold uppercase">Super Area</span>
                <span className="text-base font-extrabold text-[#0F2D4A] flex items-center justify-center gap-1 mt-1">
                  <Maximize className="w-4 h-4 text-[#10B981]" /> {property.area_sqft} Sq.Ft
                </span>
              </div>
              <div>
                <span className="text-xs text-gray-400 block font-semibold uppercase">Bedrooms</span>
                <span className="text-base font-extrabold text-[#0F2D4A] flex items-center justify-center gap-1 mt-1">
                  <Bed className="w-4 h-4 text-[#10B981]" /> {property.bedrooms || '-'} BHK
                </span>
              </div>
              <div>
                <span className="text-xs text-gray-400 block font-semibold uppercase">Bathrooms</span>
                <span className="text-base font-extrabold text-[#0F2D4A] flex items-center justify-center gap-1 mt-1">
                  <Bath className="w-4 h-4 text-[#10B981]" /> {property.bathrooms || '-'} Baths
                </span>
              </div>
            </div>

            {/* Description */}
            <Card>
              <CardHeader>
                <CardTitle>Property Overview & Details</CardTitle>
              </CardHeader>
              <CardContent className="text-xs sm:text-sm text-gray-600 leading-relaxed space-y-3">
                <p>{property.description}</p>
              </CardContent>
            </Card>

            {/* Amenities */}
            <Card>
              <CardHeader>
                <CardTitle>Amenities & Facilities</CardTitle>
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
                Property information is submitted directly by the owner. PropNexa provides algorithmic matching scores and does not guarantee ownership, document authenticity, or legal validity. Buyers and tenants should conduct due diligence.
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
                  <Link href="/owner" className="block">
                    <Button variant="primary" size="lg" className="w-full font-bold">
                      Open Owner Dashboard
                    </Button>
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

                  {/* Chat with Owner Button */}
                  <Button
                    onClick={() => setIsInquiryOpen(true)}
                    variant="outline"
                    size="md"
                    className="w-full font-bold gap-2 border-[#10B981]/50 text-[#0F2D4A] hover:bg-[#10B981]/10 shadow-xs"
                  >
                    <MessageSquare className="w-4 h-4 text-[#10B981]" /> Chat with Owner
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
                    <img
                      src={sim.image_url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=600&q=80'}
                      alt={sim.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2 right-2 bg-[#0F2D4A]/90 text-[#10B981] font-black text-[11px] px-2 py-0.5 rounded-full shadow-sm">
                      {Math.round(sim.similarity_score * 100)}% Match
                    </div>
                  </div>
                  <CardContent className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1">
                      <Badge variant="neutral" className="text-[10px] uppercase font-bold">
                        {sim.city} • {sim.sub_category || sim.category}
                      </Badge>
                      <h3 className="font-bold text-[#0F2D4A] text-sm line-clamp-1">{sim.title}</h3>
                      <div className="text-xs text-gray-500">
                        {sim.bedrooms ? `${sim.bedrooms} BHK • ` : ''}{sim.area_sqft} Sq.Ft
                      </div>
                    </div>

                    <div className="pt-2 border-t border-gray-100 flex items-center justify-between">
                      <span className="font-extrabold text-[#0F2D4A] text-sm">
                        ₹{Number(sim.price).toLocaleString('en-IN')}
                      </span>
                      <Link href={`/property/${sim.id}`}>
                        <Button variant="outline" size="sm" className="font-bold text-xs py-1 px-2.5">
                          View
                        </Button>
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

                  <div>
                    <label className="font-semibold block mb-1">Visit Date</label>
                    <input
                      type="date"
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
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

        {/* PROPERTY-SPECIFIC PRIVATE CHAT MODAL */}
        <PropertyChatModal
          isOpen={isInquiryOpen}
          onClose={() => setIsInquiryOpen(false)}
          propertyId={property.id}
          propertyTitle={property.title}
          propertyPrice={property.price}
          propertyLocation={`${property.locality ? property.locality + ', ' : ''}${property.city}`}
          propertyImage={property.images[0]}
          propertyListingType={property.listing_type}
          ownerId={property.owner_id || ''}
          ownerName={property.owner_name}
          currentUserId={currentUser?.id}
        />

      </main>

      <Footer />
    </div>
  )
}
