'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  Sparkles,
  Search,
  MapPin,
  IndianRupee,
  Home,
  Briefcase,
  TreePine,
  Building,
  CheckCircle2,
  SlidersHorizontal,
  ArrowRight,
  ArrowLeft,
  Heart,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Info,
  Layers,
  AlertCircle,
  HelpCircle,
  Filter,
  Check,
  Building2
} from 'lucide-react'
import { Button } from './Button'
import { Badge } from './Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './Card'
import { PropertyChatModal } from './PropertyChatModal'
import { createClient } from '@/lib/supabase/client'

export interface FindIdealPropertyWizardProps {
  onRequirementSaved?: () => void
  onCompareAdd?: (property: any) => void
  initialCompact?: boolean
}

export function FindIdealPropertyWizard({
  onRequirementSaved,
  onCompareAdd,
  initialCompact = false,
}: FindIdealPropertyWizardProps) {
  const [currentStep, setCurrentStep] = useState(1)
  const [isSearching, setIsSearching] = useState(false)
  const [results, setResults] = useState<any[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [allowRelaxedFlexible, setAllowRelaxedFlexible] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [savedReqSuccess, setSavedReqSuccess] = useState(false)

  // Active chat modal state
  const [activeChatProperty, setActiveChatProperty] = useState<any | null>(null)

  // Feedback state per property: { [propId]: { is_relevant, reason, submitted } }
  const [feedbackState, setFeedbackState] = useState<{
    [propId: string]: { is_relevant: boolean; reason?: string; submitted: boolean }
  }>({})

  // Form State
  const [formData, setFormData] = useState({
    // Step 1: Transaction Type
    transaction_type: 'rent' as 'buy' | 'rent' | 'lease' | 'sale',
    // Step 2: Property Type & Subcategory
    category: 'residential' as 'residential' | 'commercial' | 'land' | 'warehouse',
    sub_category: 'Apartment',
    // Step 3: Location
    city: 'Chennai',
    locality: '',
    // Step 4: Budget
    min_budget: '',
    max_budget: '50000',
    // Step 5: Specifications
    bedrooms: '2',
    bathrooms: '2',
    min_area_sqft: '1000',
    amenities: ['Power Backup', 'Covered Car Parking'] as string[],
    // Step 6: Mandatory vs Flexible Flags
    mandatory_location: true,
    mandatory_budget: true,
    mandatory_bedrooms: true,
    mandatory_property_type: true,
    mandatory_amenities: false,
  })

  const totalSteps = 6

  const availableSubCategories = {
    residential: ['Apartment', 'Independent House', 'Villa', 'Builder Floor', 'Penthouse'],
    commercial: ['Office', 'Shop', 'Showroom', 'Coworking Space', 'Commercial Building'],
    land: ['Residential Plot', 'Commercial Plot', 'Agricultural Land', 'Industrial Land'],
    warehouse: ['Industrial Storage', 'Logistics Hub', 'Cold Storage', 'Godown'],
  }

  const commonAmenities = [
    'Power Backup',
    'Covered Car Parking',
    'Security Guard',
    'CCTV Surveillance',
    'Elevator / Lift',
    'Modular Kitchen',
    'Air Conditioning',
    '24/7 Water Supply',
    'Gym / Fitness Room',
    'Swimming Pool',
    'Gated Community',
  ]

  const toggleAmenity = (item: string) => {
    setFormData((prev) => {
      const exists = prev.amenities.includes(item)
      return {
        ...prev,
        amenities: exists
          ? prev.amenities.filter((a) => a !== item)
          : [...prev.amenities, item],
      }
    })
  }

  // Handle Find Matching Properties Submission
  const handleFindProperties = async (e?: React.FormEvent, overrideRelaxed: boolean = false) => {
    if (e) e.preventDefault()
    setIsSearching(true)
    setSearchError(null)

    try {
      const normalizedTxType = formData.transaction_type === 'buy' ? 'sale' : formData.transaction_type

      const requestPayload = {
        requirements: {
          transaction_type: normalizedTxType,
          category: formData.category,
          property_type: formData.sub_category,
          city: formData.city.trim() || 'Chennai',
          locality: formData.locality.trim(),
          min_budget: Number(formData.min_budget) || 0,
          max_budget: Number(formData.max_budget) || 100000,
          flexible_budget: overrideRelaxed ? true : !formData.mandatory_budget,
          bedrooms: Number(formData.bedrooms) || 0,
          bathrooms: Number(formData.bathrooms) || 0,
          min_area_sqft: Number(formData.min_area_sqft) || 0,
          amenities: formData.amenities,
        },
        mandatory_flags: {
          location: formData.mandatory_location,
          budget: overrideRelaxed ? false : formData.mandatory_budget,
          bedrooms: formData.mandatory_bedrooms,
          property_type: formData.mandatory_property_type,
          amenities: formData.mandatory_amenities,
        },
      }

      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestPayload),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to calculate matching properties')
      }

      setResults(data.recommendations || [])
      setHasSearched(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error executing matching engine'
      setSearchError(msg)
    } finally {
      setIsSearching(false)
    }
  }

  // Save requirement to database
  const handleSaveRequirementToProfile = async () => {
    try {
      const normalizedTxType = formData.transaction_type === 'buy' ? 'sale' : formData.transaction_type
      const res = await fetch('/api/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `Looking for ${formData.sub_category} in ${formData.locality || formData.city}`,
          transaction_type: normalizedTxType,
          category: formData.category,
          property_type: formData.sub_category,
          city: formData.city.trim(),
          locality: formData.locality.trim() || null,
          min_budget: Number(formData.min_budget) || 0,
          max_budget: Number(formData.max_budget) || 50000,
          flexible_budget: !formData.mandatory_budget,
          bedrooms: Number(formData.bedrooms) || 1,
          bathrooms: Number(formData.bathrooms) || 1,
          min_area_sqft: Number(formData.min_area_sqft) || 0,
          amenities: formData.amenities,
        }),
      })

      if (res.ok) {
        setSavedReqSuccess(true)
        if (onRequirementSaved) onRequirementSaved()
      }
    } catch (err) {
      console.error('Failed to save requirement:', err)
    }
  }

  // Handle Recommendation Feedback (Relevant / Not Relevant)
  const handleFeedback = async (propertyId: string, score: number, isRelevant: boolean, reason?: string) => {
    try {
      setFeedbackState((prev) => ({
        ...prev,
        [propertyId]: { is_relevant: isRelevant, reason, submitted: true },
      }))

      await fetch('/api/recommendations/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          property_id: propertyId,
          recommendation_score: score,
          is_relevant: isRelevant,
          unmatched_reason: reason || null,
        }),
      })
    } catch (err) {
      console.error('Failed to record feedback:', err)
    }
  }

  // Toggle Favorite
  const handleSaveFavorite = async (propertyId: string) => {
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        alert('Please log in to save favorites.')
        return
      }
      await supabase.from('saved_properties').insert({
        user_id: user.id,
        property_id: propertyId,
      })
      alert('Property saved to your favorites!')
    } catch {
      // Graceful
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 shadow-md overflow-hidden">
      
      {/* HEADER BANNER */}
      <div className="bg-gradient-to-r from-[#0F2D4A] to-[#1A4974] text-white p-6 sm:p-8 space-y-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <Badge variant="emerald" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 font-bold gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Find My Ideal Property
          </Badge>
          {!hasSearched && (
            <span className="text-xs font-mono text-slate-300">
              Step {currentStep} of {totalSteps}
            </span>
          )}
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          Tell us what you're looking for. We'll find properties that match your needs.
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
          Our Multi-Criteria Decision-Making (WSM) algorithm scores active listings across location, budget, layout, and amenities while strictly respecting your mandatory constraints.
        </p>

        {/* Step Progress Bar (During Wizard) */}
        {!hasSearched && (
          <div className="w-full bg-slate-700/60 rounded-full h-1.5 mt-4 overflow-hidden">
            <div
              className="bg-[#10B981] h-full transition-all duration-300 rounded-full"
              style={{ width: `${(currentStep / totalSteps) * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* WIZARD CONTENT AREA */}
      <div className="p-6 sm:p-8">
        
        {/* ==================================================== */}
        {/* VIEW 1: GUIDED 6-STEP WIZARD                          */}
        {/* ==================================================== */}
        {!hasSearched ? (
          <div className="space-y-8 max-w-3xl mx-auto">
            
            {/* STEP 1: What are you looking for? */}
            {currentStep === 1 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 1: What are you looking to do?</h3>
                  <p className="text-xs text-gray-500">Choose the type of real estate transaction you require.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'buy' })}
                    className={`p-6 rounded-2xl border-2 text-left transition-all space-y-3 ${
                      formData.transaction_type === 'buy'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#10B981] flex items-center justify-center font-bold">
                      <Home className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Buy a Property</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Outright purchase of residential or commercial property.</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'rent' })}
                    className={`p-6 rounded-2xl border-2 text-left transition-all space-y-3 ${
                      formData.transaction_type === 'rent'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#0F2D4A] flex items-center justify-center font-bold">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Rent a Property</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Short to mid-term rental agreements (monthly pay).</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'lease' })}
                    className={`p-6 rounded-2xl border-2 text-left transition-all space-y-3 ${
                      formData.transaction_type === 'lease'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Lease a Property</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Long-term corporate or residential multi-year lease.</p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: What type of property? */}
            {currentStep === 2 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 2: What category and property type?</h3>
                  <p className="text-xs text-gray-500">Select the asset class and specific architecture layout.</p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { key: 'residential', label: 'Residential', icon: Home },
                    { key: 'commercial', label: 'Commercial', icon: Briefcase },
                    { key: 'land', label: 'Land / Plot', icon: TreePine },
                    { key: 'warehouse', label: 'Warehouse', icon: Building },
                  ].map((cat) => {
                    const IconComp = cat.icon
                    const isSelected = formData.category === cat.key
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => {
                          setFormData({
                            ...formData,
                            category: cat.key as any,
                            sub_category: availableSubCategories[cat.key as keyof typeof availableSubCategories][0],
                          })
                        }}
                        className={`p-4 rounded-2xl border-2 text-center transition-all space-y-2 ${
                          isSelected
                            ? 'border-[#10B981] bg-emerald-50/50 shadow-xs'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg mx-auto flex items-center justify-center ${isSelected ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <span className="block font-bold text-xs text-[#0F2D4A]">{cat.label}</span>
                      </button>
                    )
                  })}
                </div>

                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Select Specific Layout / Subcategory:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {availableSubCategories[formData.category as keyof typeof availableSubCategories].map((sub) => {
                      const isSubSelected = formData.sub_category === sub
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setFormData({ ...formData, sub_category: sub })}
                          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                            isSubSelected
                              ? 'bg-[#0F2D4A] text-white shadow-xs'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {sub}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: Preferred Location */}
            {currentStep === 3 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 3: Where do you want the property to be located?</h3>
                  <p className="text-xs text-gray-500">Provide your target city and preferred neighborhood or locality.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Target City
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      placeholder="e.g. Chennai, Bangalore, Coimbatore"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Locality / Neighborhood (Optional but Recommended)
                    </label>
                    <input
                      type="text"
                      value={formData.locality}
                      onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                      placeholder="e.g. Adyar, Indiranagar, Whitefield, Anna Nagar"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: Budget */}
            {currentStep === 4 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 4: What is your financial budget?</h3>
                  <p className="text-xs text-gray-500">
                    {formData.transaction_type === 'rent'
                      ? 'Specify your target monthly rental budget in INR (₹).'
                      : 'Specify your target total acquisition price in INR (₹).'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Minimum Budget (₹)
                    </label>
                    <input
                      type="number"
                      value={formData.min_budget}
                      onChange={(e) => setFormData({ ...formData, min_budget: e.target.value })}
                      placeholder="e.g. 15000"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Maximum Budget (₹) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={formData.max_budget}
                      onChange={(e) => setFormData({ ...formData, max_budget: e.target.value })}
                      placeholder="e.g. 50000"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 5: Specifications & Amenities */}
            {currentStep === 5 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 5: Layout & Requested Amenities</h3>
                  <p className="text-xs text-gray-500">All fields are optional. Choose the amenities that matter most to you.</p>
                </div>

                {formData.category === 'residential' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Bedrooms (BHK)
                      </label>
                      <select
                        value={formData.bedrooms}
                        onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:outline-none cursor-pointer"
                      >
                        <option value="1">1 BHK</option>
                        <option value="2">2 BHK</option>
                        <option value="3">3 BHK</option>
                        <option value="4">4+ BHK</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Min Built-up Area (Sq.Ft)
                      </label>
                      <input
                        type="number"
                        value={formData.min_area_sqft}
                        onChange={(e) => setFormData({ ...formData, min_area_sqft: e.target.value })}
                        placeholder="e.g. 1200"
                        className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Select Preferred Amenities:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {commonAmenities.map((amenity) => {
                      const isChecked = formData.amenities.includes(amenity)
                      return (
                        <button
                          key={amenity}
                          type="button"
                          onClick={() => toggleAmenity(amenity)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5 ${
                            isChecked
                              ? 'bg-emerald-50 border-[#10B981] text-[#0F2D4A] font-bold'
                              : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                          }`}
                        >
                          {isChecked && <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />}
                          {amenity}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 6: Mandatory vs Flexible Constraints */}
            {currentStep === 6 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-5 h-5 text-[#10B981]" />
                    <h3 className="text-lg font-bold text-[#0F2D4A]">Step 6: Set Mandatory vs Flexible Constraints</h3>
                  </div>
                  <p className="text-xs text-gray-500">
                    PropNexa never silently ignores your mandatory requirements. Mark which preferences are strict and which can allow flexible matching.
                  </p>
                </div>

                <div className="space-y-3 bg-slate-50 p-5 rounded-2xl border border-gray-200 text-xs">
                  
                  {/* Location constraint */}
                  <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Location Requirement ({formData.city}{formData.locality ? ` - ${formData.locality}` : ''})</span>
                      <span className="text-gray-500 text-[11px]">Must the property be located in this city/locality?</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_location: true })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs ${formData.mandatory_location ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'}`}
                      >
                        Mandatory
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_location: false })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs ${!formData.mandatory_location ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'}`}
                      >
                        Flexible
                      </button>
                    </div>
                  </div>

                  {/* Budget constraint */}
                  <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Maximum Budget (₹ {Number(formData.max_budget).toLocaleString('en-IN')})</span>
                      <span className="text-gray-500 text-[11px]">Can we suggest listings slightly over budget if they are an exceptional match?</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_budget: true })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs ${formData.mandatory_budget ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'}`}
                      >
                        Strict Limit
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_budget: false })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs ${!formData.mandatory_budget ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'}`}
                      >
                        Flexible (+10%)
                      </button>
                    </div>
                  </div>

                  {/* Bedroom constraint */}
                  {formData.category === 'residential' && (
                    <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                      <div>
                        <span className="font-bold text-[#0F2D4A] block">Bedrooms ({formData.bedrooms} BHK)</span>
                        <span className="text-gray-500 text-[11px]">Is the bedroom count a strict requirement or preferred?</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, mandatory_bedrooms: true })}
                          className={`px-3 py-1 rounded-lg font-bold text-xs ${formData.mandatory_bedrooms ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                          Mandatory
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, mandatory_bedrooms: false })}
                          className={`px-3 py-1 rounded-lg font-bold text-xs ${!formData.mandatory_bedrooms ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                          Flexible (&plusmn;1 BHK)
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            )}

            {/* ERROR BANNER */}
            {searchError && (
              <div className="p-4 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
            )}

            {/* WIZARD NAVIGATION BUTTONS */}
            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              {currentStep > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={() => setCurrentStep(currentStep - 1)}
                  className="gap-1 font-bold"
                >
                  <ArrowLeft className="w-4 h-4" /> Back
                </Button>
              ) : (
                <div />
              )}

              {currentStep < totalSteps ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  onClick={() => setCurrentStep(currentStep + 1)}
                  className="gap-1 font-bold"
                >
                  Next Step <ArrowRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  disabled={isSearching}
                  onClick={(e) => handleFindProperties(e, false)}
                  className="font-extrabold gap-2 shadow-md px-6"
                >
                  <Sparkles className="w-5 h-5 text-[#0F2D4A]" />
                  {isSearching ? 'Calculating WSM Scores...' : 'Find Matching Properties'}
                </Button>
              )}
            </div>

          </div>
        ) : (
          /* ==================================================== */
          /* VIEW 2: RANKED RECOMMENDATION RESULTS                */
          /* ==================================================== */
          <div className="space-y-6">
            
            {/* Top Bar: Search Summary & Edit Preferences */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="mint" className="font-bold">
                    Found {results.length} Matching {results.length === 1 ? 'Property' : 'Properties'}
                  </Badge>
                  <span className="text-xs font-semibold text-gray-600">
                    {formData.category.toUpperCase()} • {formData.sub_category} • {formData.city} • Max ₹{Number(formData.max_budget).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  Ranked by Multi-Criteria Decision-Making (WSM) matching percentage.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHasSearched(false)
                    setCurrentStep(1)
                  }}
                  className="font-bold text-xs"
                >
                  Edit Search Preferences
                </Button>
                
                <Button
                  variant="primary"
                  size="sm"
                  disabled={savedReqSuccess}
                  onClick={handleSaveRequirementToProfile}
                  className="font-bold text-xs gap-1"
                >
                  {savedReqSuccess ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />}
                  {savedReqSuccess ? 'Saved to Profile' : 'Save as Active Requirement'}
                </Button>
              </div>
            </div>

            {/* RESULTS LIST */}
            {results.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {results.map((rec) => {
                  const prop = rec.property
                  const score = rec.overallScore || 0
                  const feedback = feedbackState[prop.id]

                  return (
                    <Card key={prop.id} className="border-gray-200 shadow-xs flex flex-col justify-between overflow-hidden group hover:border-[#10B981] transition-all">
                      <div>
                        {/* Image & Match Score Badge */}
                        <div className="relative h-48 bg-slate-100 overflow-hidden">
                          <img
                            src={prop.image_url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'}
                            alt={prop.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                          />
                          <div className="absolute top-3 left-3 bg-[#0F2D4A]/90 backdrop-blur-md text-white px-3 py-1 rounded-full text-xs font-black flex items-center gap-1.5 shadow-sm">
                            <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />
                            {score}% Match
                          </div>
                          <div className="absolute top-3 right-3 bg-white/95 px-2.5 py-1 rounded-full text-xs font-extrabold text-[#0F2D4A] shadow-xs">
                            ₹ {prop.price.toLocaleString('en-IN')}
                            {prop.listing_type === 'rent' && <span className="text-[10px] text-gray-500 font-normal"> / mo</span>}
                          </div>
                        </div>

                        {/* Property Body */}
                        <CardHeader className="p-4 space-y-1">
                          <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                            <span>{prop.category}</span> • <span>{prop.sub_category || 'Apartment'}</span>
                          </div>
                          <CardTitle className="text-base font-extrabold text-[#0F2D4A] line-clamp-1">
                            {prop.title}
                          </CardTitle>
                          <p className="text-xs text-gray-500 flex items-center gap-1 line-clamp-1">
                            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                            {prop.locality ? `${prop.locality}, ` : ''}{prop.city}
                          </p>
                        </CardHeader>

                        {/* WSM Match Explanation Breakdown */}
                        <CardContent className="px-4 pb-2 space-y-2 text-xs">
                          <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 space-y-1 text-[11px]">
                            <div className="font-bold text-[#0F2D4A] flex items-center gap-1">
                              <Info className="w-3.5 h-3.5 text-[#10B981]" /> Why this matches:
                            </div>
                            <p className="text-gray-600">{rec.explanation || 'Matches your required location and budget profile.'}</p>
                            
                            <div className="grid grid-cols-2 gap-1 pt-1 font-medium text-[10px]">
                              <span className={rec.attributeScores?.location >= 65 ? 'text-emerald-700 font-bold' : 'text-gray-500'}>
                                Location: {rec.attributeScores?.location >= 65 ? 'Matched ✓' : 'Partial'}
                              </span>
                              <span className={rec.attributeScores?.budget >= 70 ? 'text-emerald-700 font-bold' : 'text-gray-500'}>
                                Budget: {rec.attributeScores?.budget >= 70 ? 'Matched ✓' : 'Partial'}
                              </span>
                              <span className={rec.attributeScores?.bedrooms >= 70 ? 'text-emerald-700 font-bold' : 'text-gray-500'}>
                                Bedrooms: {rec.attributeScores?.bedrooms >= 70 ? 'Matched ✓' : 'Adjusted'}
                              </span>
                              <span className={rec.attributeScores?.amenities >= 50 ? 'text-emerald-700 font-bold' : 'text-gray-500'}>
                                Amenities: {Math.round(rec.attributeScores?.amenities || 0)}%
                              </span>
                            </div>
                          </div>
                        </CardContent>
                      </div>

                      {/* Card Actions & Recommendation Feedback */}
                      <div className="p-4 pt-2 border-t border-gray-100 space-y-2.5">
                        <div className="grid grid-cols-2 gap-2">
                          <Link href={`/property/${prop.id}`} className="w-full">
                            <Button variant="outline" size="sm" className="w-full font-bold text-xs">
                              View Details
                            </Button>
                          </Link>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveChatProperty(prop)}
                            className="w-full font-bold text-xs gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Chat
                          </Button>
                        </div>

                        {/* Utility Bar: Save, Compare, Feedback */}
                        <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100/80">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleSaveFavorite(prop.id)}
                              className="text-gray-500 hover:text-rose-600 transition-colors p-1"
                              title="Save to favorites"
                            >
                              <Heart className="w-4 h-4" />
                            </button>
                            {onCompareAdd && (
                              <button
                                onClick={() => onCompareAdd(prop)}
                                className="text-[11px] text-gray-500 hover:text-[#0F2D4A] font-semibold"
                              >
                                + Compare
                              </button>
                            )}
                          </div>

                          {/* Recommendation Feedback Action */}
                          <div className="flex items-center gap-1.5">
                            {feedback?.submitted ? (
                              <span className="text-[10px] text-[#10B981] font-bold">Feedback Recorded ✓</span>
                            ) : (
                              <>
                                <span className="text-[10px] text-gray-400">Relevant?</span>
                                <button
                                  onClick={() => handleFeedback(prop.id, score, true)}
                                  className="p-1 rounded-md text-gray-400 hover:text-[#10B981] hover:bg-emerald-50 transition-colors"
                                  title="Relevant match"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => {
                                    const reason = prompt(
                                      'Why is this recommendation not relevant?\n1. location_unsuitable\n2. price_too_high\n3. property_type_unsuitable\n4. facilities_missing\n5. other',
                                      'price_too_high'
                                    )
                                    handleFeedback(prop.id, score, false, reason || 'other')
                                  }}
                                  className="p-1 rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition-colors"
                                  title="Not relevant"
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                      </div>
                    </Card>
                  )
                })}
              </div>
            ) : (
              /* EMPTY RESULTS STATE WITH RELAXATION PROMPT */
              <div className="bg-slate-50 p-8 rounded-3xl border border-gray-200 text-center space-y-4 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">No Exact Matches Found</h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    We could not find active properties that satisfy all your mandatory criteria simultaneously in {formData.city}.
                  </p>
                </div>

                <div className="p-4 bg-white rounded-2xl border border-amber-200/80 text-xs text-gray-700 space-y-2 text-left">
                  <div className="font-bold text-[#0F2D4A] flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-amber-600" />
                    Would you like to relax your flexible constraints?
                  </div>
                  <p className="text-[11px] text-gray-500">
                    With your explicit permission, we can check listings with a flexible budget (+10%) or within adjacent localities while strictly keeping your mandatory conditions intact.
                  </p>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleFindProperties(undefined, true)}
                    className="w-full font-bold mt-2"
                  >
                    Show Properties with Flexible Tolerance
                  </Button>
                </div>
              </div>
            )}

          </div>
        )}

      </div>

      {/* PROPERTY CHAT MODAL TRIGGERED FROM RESULT CARDS */}
      {activeChatProperty && (
        <PropertyChatModal
          isOpen={!!activeChatProperty}
          onClose={() => setActiveChatProperty(null)}
          propertyId={activeChatProperty.id}
          propertyTitle={activeChatProperty.title}
          propertyPrice={activeChatProperty.price}
          propertyLocation={`${activeChatProperty.locality ? activeChatProperty.locality + ', ' : ''}${activeChatProperty.city}`}
          propertyImage={activeChatProperty.image_url}
          propertyListingType={activeChatProperty.listing_type}
          ownerId={activeChatProperty.owner_id || ''}
          ownerName={activeChatProperty.owner_name || 'Property Owner'}
        />
      )}

    </div>
  )
}
