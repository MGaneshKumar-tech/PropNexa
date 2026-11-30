'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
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
  Sparkles
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { FindIdealPropertyWizard } from '@/components/ui/FindIdealPropertyWizard'
import { ConversationsInbox } from '@/components/ui/ConversationsInbox'
import { createClient } from '@/lib/supabase/client'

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

export default function CustomerDashboardPage() {
  const [activeTab, setActiveTab] = useState<'wizard' | 'recommendations' | 'requirements' | 'favorites' | 'offers' | 'visits' | 'inquiries'>('wizard')
  const [userName, setUserName] = useState('Customer')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)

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

  // Visits State
  const [visitsList, setVisitsList] = useState<any[]>([])

  // Inquiries State
  const [inquiriesList, setInquiriesList] = useState<any[]>([])

  useEffect(() => {
    async function fetchCustomerData() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (user) {
          setCurrentUserId(user.id)
          const { data: profile } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', user.id)
            .single()

          if (profile?.full_name) {
            setUserName(profile.full_name)
          }

          // 1. Fetch Customer Requirements
          fetchRequirements()

          // 2. Fetch Favorites
          fetchFavorites(user.id)

          // 3. Fetch Offers
          fetchOffers()

          // 4. Fetch Visits
          fetchVisits()

          // 5. Fetch Inquiries
          const { data: inqs } = await supabase
            .from('inquiries')
            .select('*, properties(title, city, price)')
            .eq('sender_id', user.id)
            .order('created_at', { ascending: false })

          if (inqs) setInquiriesList(inqs)
        }
      } catch (err) {
        console.error('Failed to load customer data:', err)
      }
    }
    fetchCustomerData()
  }, [])

  const fetchRequirements = async () => {
    try {
      const res = await fetch('/api/requirements')
      if (res.ok) {
        const data = await res.json()
        const reqs = data.requirements || []
        setRequirements(reqs)

        if (reqs.length > 0) {
          setSelectedReqForRecs(reqs[0].id)
          fetchRecommendationsForRequirement(reqs[0])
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
          const img = prop?.property_images?.find((i: any) => i.is_primary)?.image_url ||
            prop?.property_images?.[0]?.image_url || ''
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
        fetchRequirements()
      }
    } catch (err) {
      console.error('Failed to submit requirement:', err)
    } finally {
      setIsSubmittingReq(false)
    }
  }

  // Delete Requirement
  const handleDeleteRequirement = async (id: string) => {
    try {
      const res = await fetch(`/api/requirements?id=${id}`, { method: 'DELETE' })
      if (res.ok) {
        setRequirements((prev) => prev.filter((r) => r.id !== id))
        if (selectedReqForRecs === id) {
          setRecommendations([])
        }
      }
    } catch (err) {
      console.error('Failed to delete requirement:', err)
    }
  }

  // Remove Favorite
  const handleRemoveFavorite = async (favId: string) => {
    try {
      const supabase = createClient()
      await supabase.from('saved_properties').delete().eq('id', favId)
      setFavorites((prev) => prev.filter((f) => f.id !== favId))
    } catch (err) {
      console.error('Failed to remove favorite:', err)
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
      if (res.ok) fetchVisits()
    } catch (err) {
      console.error('Failed to cancel visit:', err)
    }
  }

  // Withdraw Offer
  const handleWithdrawOffer = async (offerId: string) => {
    try {
      const res = await fetch('/api/offers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ offer_id: offerId, action: 'withdraw' }),
      })
      if (res.ok) fetchOffers()
    } catch (err) {
      console.error('Failed to withdraw offer:', err)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Customer Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome back, {userName}</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Explore intelligent recommendations, manage search requirements, and track visit bookings.
            </p>
          </div>

          <Button
            onClick={() => setIsRequirementModalOpen(true)}
            variant="primary"
            className="font-bold gap-1.5 shadow-md"
          >
            <Plus className="w-4 h-4" /> Add Property Requirement
          </Button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-gray-200 gap-2 sm:gap-6 text-xs font-bold overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('wizard')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'wizard'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#10B981]" /> Find My Ideal Property
          </button>

          <button
            onClick={() => setActiveTab('recommendations')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'recommendations'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Scale className="w-4 h-4" /> Recommended Properties ({recommendations.length})
          </button>

          <button
            onClick={() => setActiveTab('requirements')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'requirements'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <FileCheck className="w-4 h-4" /> My Requirements ({requirements.length})
          </button>

          <button
            onClick={() => setActiveTab('favorites')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'favorites'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Heart className="w-4 h-4" /> Saved Favorites ({favorites.length})
          </button>

          <button
            onClick={() => setActiveTab('offers')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'offers'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <DollarSign className="w-4 h-4" /> My Offers ({offersList.length})
          </button>

          <button
            onClick={() => setActiveTab('visits')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'visits'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <CalendarCheck className="w-4 h-4" /> Visit Bookings ({visitsList.length})
          </button>

          <button
            onClick={() => setActiveTab('inquiries')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'inquiries'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <MessageSquare className="w-4 h-4" /> Customer Enquiries & Messages ({inquiriesList.length})
          </button>
        </div>

        {/* TAB 0: FIND MY IDEAL PROPERTY WIZARD */}
        {activeTab === 'wizard' && (
          <div className="space-y-6">
            <FindIdealPropertyWizard
              onRequirementSaved={() => {
                fetchRequirements()
                setActiveTab('recommendations')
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
                    {recommendations.map((rec: any) => (
                      <Card key={rec.property.id} className="border-gray-200 shadow-xs flex flex-col justify-between overflow-hidden">
                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <Badge variant="mint" className="font-extrabold text-xs">
                              {rec.score}% Match
                            </Badge>
                            <span className="text-[11px] font-semibold text-gray-500 uppercase">
                              {rec.property.listing_type}
                            </span>
                          </div>

                          <h3 className="font-bold text-[#0F2D4A] text-sm line-clamp-1">
                            {rec.property.title}
                          </h3>

                          <div className="text-lg font-black text-[#0F2D4A]">
                            ₹{Number(rec.property.price).toLocaleString('en-IN')}
                          </div>

                          <div className="text-xs text-gray-500">
                            {rec.property.city} {rec.property.locality ? `• ${rec.property.locality}` : ''} • {rec.property.bedrooms} BHK • {rec.property.area_sqft} sq.ft
                          </div>

                          <p className="text-[11px] text-[#10B981] font-semibold italic border-t pt-2 border-gray-100">
                            &ldquo;{rec.explanation}&rdquo;
                          </p>
                        </div>

                        <div className="p-3 bg-slate-50 border-t border-gray-100 flex items-center justify-between text-xs">
                          <span className="text-gray-500">Score Breakdown:</span>
                          <Link href={`/property/${rec.property.id}`}>
                            <Button variant="outline" size="sm" className="font-bold">
                              View Details
                            </Button>
                          </Link>
                        </div>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="p-12 text-center text-xs text-gray-500 bg-slate-50 rounded-2xl border border-dashed space-y-3">
                    <p>No exact matching properties found for this requirement.</p>
                    <Button
                      onClick={() => setIsRequirementModalOpen(true)}
                      variant="primary"
                      size="sm"
                      className="font-bold"
                    >
                      Create or Adjust Preferences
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
                            setActiveTab('recommendations')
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
                      <Link href={`/property/${fav.propertyId}`}>
                        <Button variant="outline" size="sm" className="font-bold">View</Button>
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
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {offersList.map((off: any) => (
                        <tr key={off.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">{off.properties?.title}</td>
                          <td className="px-5 py-4">₹{Number(off.properties?.price).toLocaleString()}</td>
                          <td className="px-5 py-4 font-bold text-[#10B981]">₹{Number(off.offer_amount).toLocaleString()}</td>
                          <td className="px-5 py-4">
                            {off.counter_amount ? `₹${Number(off.counter_amount).toLocaleString()}` : '—'}
                          </td>
                          <td className="px-5 py-4">
                            <Badge variant={off.status === 'accepted' ? 'emerald' : off.status === 'rejected' ? 'neutral' : 'warning'}>
                              {off.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            {off.status === 'pending' && (
                              <button
                                onClick={() => handleWithdrawOffer(off.id)}
                                className="text-rose-600 hover:underline font-semibold"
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

        {/* TAB 6: MESSAGES & CHAT */}
        {activeTab === 'inquiries' && (
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-3xl border border-gray-200 shadow-xs flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F2D4A] flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-[#10B981]" /> Conversations & Owner Chat
                </h2>
                <p className="text-xs text-gray-500">
                  Property-specific private messaging system directly with verified property owners
                </p>
              </div>
            </div>
            <ConversationsInbox
              currentUserId={currentUserId || ''}
              userRole="customer"
            />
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
