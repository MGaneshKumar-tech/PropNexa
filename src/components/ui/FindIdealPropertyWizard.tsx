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
  Building2,
  Edit3,
  Car,
  Sofa
} from 'lucide-react'
import { Button, buttonVariants } from './Button'
import { Badge } from './Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './Card'
import { InquiryModal } from './InquiryModal'
import { createClient } from '@/lib/supabase/client'
import {
  extractRequirementsFromQuery,
  type ExtractedPropertyRequirement,
} from '@/lib/search/nlRequirementExtractor'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'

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
  const [searchError, setSearchError] = useState<string | null>(null)
  const [stepValidationMsg, setStepValidationMsg] = useState<string | null>(null)
  const [savedReqSuccess, setSavedReqSuccess] = useState(false)

  // Inquiry modal state & tiered search results
  const [inquiryProperty, setInquiryProperty] = useState<any | null>(null)
  const [nlPrompt, setNlPrompt] = useState('')
  const [nlParsedNote, setNlParsedNote] = useState<string | null>(null)
  const [extractedInfo, setExtractedInfo] = useState<ExtractedPropertyRequirement | null>(null)
  const [hasExactMatch, setHasExactMatch] = useState(true)
  const [noExactMatchMessage, setNoExactMatchMessage] = useState<string | null>(null)
  const [strongMatches, setStrongMatches] = useState<any[]>([])
  const [relatedAlternatives, setRelatedAlternatives] = useState<any[]>([])
  const [showAlternatives, setShowAlternatives] = useState(false)

  const runNaturalLanguageSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim()
    if (!trimmed) return
    setIsSearching(true)
    setSearchError(null)
    setShowAlternatives(false)
    try {
      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ natural_query: trimmed }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Failed to search properties for your request')
      }
      setExtractedInfo(data.extractedRequirements || null)
      setHasExactMatch(Boolean(data.hasExactMatch))
      setNoExactMatchMessage(data.noExactMatchMessage || null)
      setResults(data.exactMatches || [])
      setStrongMatches(data.strongMatches || [])
      setRelatedAlternatives(data.relatedAlternatives || [])
      setHasSearched(true)
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Error executing intelligent property search')
    } finally {
      setIsSearching(false)
    }
  }

  const handleParseNaturalRequirement = (runImmediately: boolean = false) => {
    const raw = nlPrompt.trim()
    if (!raw) return

    const extracted = extractRequirementsFromQuery(raw)
    setExtractedInfo(extracted)

    const summaryParts: string[] = []
    if (extracted.property_type) summaryParts.push(extracted.property_type)
    else if (extracted.category) summaryParts.push(extracted.category)
    if (extracted.transaction_type) summaryParts.push(`For ${extracted.transaction_type}`)
    if (extracted.city) summaryParts.push(extracted.locality ? `${extracted.locality}, ${extracted.city}` : extracted.city)
    if (extracted.max_budget !== undefined) summaryParts.push(`≤ ₹${extracted.max_budget.toLocaleString('en-IN')}`)
    if (extracted.bedrooms) summaryParts.push(`${extracted.bedrooms} BHK`)
    if (extracted.amenities.length > 0) summaryParts.push(extracted.amenities.join(', '))
    if (extracted.intended_use) summaryParts.push(`Use: ${extracted.intended_use}`)

    setNlParsedNote(
      summaryParts.length > 0
        ? `Understood: ${summaryParts.join(' • ')}${extracted.missingHints.length ? ` (Optional missing: ${extracted.missingHints.join(', ')})` : ''}`
        : 'Searching available published properties matching your keywords.'
    )

    if (runImmediately) {
      runNaturalLanguageSearch(raw)
      return
    }

    // Populate clean wizard form fields ONLY from what user asked (do not carry stale constraints)
    const txType: 'buy' | 'rent' | 'lease' | '' =
      extracted.transaction_type === 'sale' ? 'buy' : extracted.transaction_type || ''
    setFormData((prev) => ({
      ...prev,
      transaction_type: txType,
      category:
        extracted.category === 'commercial' || extracted.category === 'land' || extracted.category === 'other'
          ? extracted.category
          : 'residential',
      sub_category:
        extracted.property_type ||
        (extracted.category === 'commercial'
          ? 'Office Space'
          : extracted.category === 'land'
          ? 'Residential Plot'
          : extracted.category === 'other'
          ? 'Warehouse'
          : 'Apartment'),
      city: extracted.city || '',
      locality: extracted.locality || '',
      min_budget: extracted.min_budget ? String(extracted.min_budget) : '',
      max_budget: extracted.max_budget ? String(extracted.max_budget) : '',
      bedrooms: extracted.bedrooms ? String(extracted.bedrooms) : '',
      bathrooms: extracted.bathrooms ? String(extracted.bathrooms) : '',
      min_area_sqft: extracted.min_area_sqft ? String(extracted.min_area_sqft) : '',
      furnishing: extracted.furnishing || 'any',
      parking: extracted.parking_required ? 'car' : 'any',
      amenities: extracted.amenities,
      mandatory_location: Boolean(extracted.city),
      mandatory_budget: extracted.max_budget !== undefined,
      mandatory_bedrooms: Boolean(extracted.bedrooms),
      mandatory_property_type: Boolean(extracted.property_type),
      mandatory_amenities: extracted.amenities.length > 0,
    }))
  }

  // Feedback state per property
  const [feedbackState, setFeedbackState] = useState<{
    [propId: string]: { is_relevant: boolean; reason?: string; submitted: boolean }
  }>({})
  const [failedWizardImgs, setFailedWizardImgs] = useState<Record<string, boolean>>({})

  // Form State
  const [formData, setFormData] = useState({
    // Step 1: Transaction Type (optional '' means any deal type)
    transaction_type: '' as 'buy' | 'rent' | 'lease' | '',
    // Step 2: Property Category & Subcategory
    category: 'residential' as 'residential' | 'commercial' | 'land' | 'other' | '',
    sub_category: 'Apartment',
    // Step 3: Location (empty = any city)
    city: '',
    locality: '',
    // Step 4: Budget (empty = any budget)
    min_budget: '',
    max_budget: '',
    // Step 5: Additional Requirements (all optional unless selected by customer)
    bedrooms: '',
    bathrooms: '',
    min_area_sqft: '',
    furnishing: 'any' as 'any' | 'unfurnished' | 'semi-furnished' | 'fully-furnished',
    parking: 'any' as 'any' | 'car' | 'bike' | 'both',
    amenities: [] as string[],
    // Mandatory vs Flexible Flags
    mandatory_location: true,
    mandatory_budget: true,
    mandatory_bedrooms: true,
    mandatory_property_type: true,
    mandatory_amenities: false,
  })

  const totalSteps = 6

  // Exact subcategories matching DB & search service
  const availableSubCategories: Record<string, string[]> = {
    residential: ['Apartment', 'Independent House', 'Villa', 'Studio'],
    commercial: ['Office Space', 'Commercial Shop', 'Showroom', 'Warehouse'],
    land: ['Residential Plot', 'Commercial Land'],
    other: ['Warehouse', 'Farmhouse', 'Guest House'],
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

  // Validate current step before advancing
  const validateStep = (step: number): boolean => {
    setStepValidationMsg(null)

    if (step === 1) {
      if (!formData.transaction_type) {
        setStepValidationMsg('Please select a transaction type (Buy, Rent, or Lease).')
        return false
      }
    } else if (step === 2) {
      if (!formData.category || !formData.sub_category) {
        setStepValidationMsg('Please select both a property category and specific layout.')
        return false
      }
    } else if (step === 3) {
      if (!formData.city.trim()) {
        setStepValidationMsg('Target city is required. Please enter a city name (e.g. Chennai, Bangalore).')
        return false
      }
    } else if (step === 4) {
      const maxB = Number(formData.max_budget)
      const minB = Number(formData.min_budget)
      if (isNaN(maxB) || maxB <= 0) {
        setStepValidationMsg('Please enter a valid maximum budget greater than zero.')
        return false
      }
      if (formData.min_budget && !isNaN(minB) && minB > maxB) {
        setStepValidationMsg('Maximum budget must be greater than or equal to minimum budget.')
        return false
      }
    }

    return true
  }

  const handleNextStep = () => {
    if (validateStep(currentStep)) {
      if (currentStep < totalSteps) {
        setCurrentStep((prev) => prev + 1)
      } else {
        handleFindProperties()
      }
    }
  }

  const handlePrevStep = () => {
    setStepValidationMsg(null)
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1)
    }
  }

  // Handle Find Matching Properties Submission
  const handleFindProperties = async (
    e?: React.FormEvent,
    overrideRelaxed: boolean = false,
    overrideData?: typeof formData
  ) => {
    if (e) e.preventDefault()
    setIsSearching(true)
    setSearchError(null)
    setShowAlternatives(false)
    const activeData = overrideData || formData

    try {
      const normalizedTxType = activeData.transaction_type === 'buy' ? 'sale' : activeData.transaction_type

      const requestPayload = {
        title: `Seeking ${activeData.sub_category || activeData.category || 'property'}${activeData.city ? ` in ${activeData.locality || activeData.city}` : ''}`,
        transaction_type: normalizedTxType,
        category: activeData.category,
        property_type: activeData.sub_category,
        city: activeData.city.trim(),
        locality: activeData.locality.trim(),
        min_budget: Number(activeData.min_budget) || 0,
        max_budget: Number(activeData.max_budget) || 0,
        flexible_budget: overrideRelaxed ? true : !(Number(activeData.max_budget) > 0 && activeData.mandatory_budget),
        bedrooms: Number(activeData.bedrooms) || 0,
        bathrooms: Number(activeData.bathrooms) || 0,
        min_area_sqft: Number(activeData.min_area_sqft) || 0,
        amenities: activeData.amenities,
        mandatory_flags: {
          location: overrideRelaxed ? false : Boolean(activeData.city.trim()) && activeData.mandatory_location,
          budget: overrideRelaxed ? false : Number(activeData.max_budget) > 0 && activeData.mandatory_budget,
          bedrooms: overrideRelaxed ? false : Number(activeData.bedrooms) > 0 && activeData.mandatory_bedrooms,
          property_type: Boolean(activeData.sub_category) && activeData.mandatory_property_type,
          amenities: activeData.amenities.length > 0 && activeData.mandatory_amenities,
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

      setExtractedInfo(data.extractedRequirements || null)
      setHasExactMatch(Boolean(data.hasExactMatch))
      setNoExactMatchMessage(data.noExactMatchMessage || null)
      setResults(data.exactMatches || data.recommendations || [])
      setStrongMatches(data.strongMatches || [])
      setRelatedAlternatives(data.relatedAlternatives || [])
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
        alert('Please sign in to save favorite properties to your dashboard.')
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
          Tell us what you&apos;re looking for. We&apos;ll find properties that match your needs.
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
          Our Multi-Criteria Decision-Making (WSM) algorithm transparently evaluates location, budget, layout, and amenities while strictly respecting your mandatory constraints.
        </p>

        {/* Step Progress Bar */}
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
            {/* Quick Natural-Language Requirement Parser */}
            <div className="bg-slate-50 border border-emerald-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-extrabold text-[#0F2D4A] flex items-center gap-1.5">
                  <Search className="w-4 h-4 text-[#10B981]" />
                  Describe Your Ideal Property (Quick Reverse Search)
                </span>
                <span className="text-[10px] font-semibold text-gray-500">
                  Deterministic extraction — no external AI required
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={nlPrompt}
                  onChange={(e) => setNlPrompt(e.target.value)}
                  placeholder='e.g. "I need a 2-bedroom residential property for rent in Sivakasi within 20000 with parking"'
                  className="flex-1 px-3.5 py-2.5 bg-white border border-gray-200 rounded-xl text-xs font-medium text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => handleParseNaturalRequirement(false)}
                  className="font-bold whitespace-nowrap"
                >
                  Auto-Fill Criteria
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => handleParseNaturalRequirement(true)}
                  className="font-bold whitespace-nowrap"
                >
                  Search Now
                </Button>
              </div>
              {nlParsedNote && (
                <p className="text-[11px] font-semibold text-[#10B981] bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                  {nlParsedNote}
                </p>
              )}
            </div>
            
            {/* STEP 1: Transaction Type */}
            {currentStep === 1 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 1: What type of transaction do you require?</h3>
                  <p className="text-xs text-gray-500">Choose whether you are looking to buy, rent, or lease property.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: '' })}
                    className={`p-5 rounded-2xl border-2 text-left transition-all space-y-3 cursor-pointer ${
                      formData.transaction_type === ''
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs ring-2 ring-[#10B981]/20'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0F2D4A] flex items-center justify-center font-bold">
                      <Filter className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Any Deal Type</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Filter by property category without restricting Sale/Rent/Lease.</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'buy' })}
                    className={`p-5 rounded-2xl border-2 text-left transition-all space-y-3 cursor-pointer ${
                      formData.transaction_type === 'buy'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs ring-2 ring-[#10B981]/20'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#10B981] flex items-center justify-center font-bold">
                      <Home className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Buy</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Outright purchase of residential or commercial property.</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'rent' })}
                    className={`p-5 rounded-2xl border-2 text-left transition-all space-y-3 cursor-pointer ${
                      formData.transaction_type === 'rent'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs ring-2 ring-[#10B981]/20'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#0F2D4A] flex items-center justify-center font-bold">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Rent</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Monthly rental agreements for customers and businesses.</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, transaction_type: 'lease' })}
                    className={`p-5 rounded-2xl border-2 text-left transition-all space-y-3 cursor-pointer ${
                      formData.transaction_type === 'lease'
                        ? 'border-[#10B981] bg-emerald-50/40 shadow-xs ring-2 ring-[#10B981]/20'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-extrabold text-[#0F2D4A] text-base">Lease</h4>
                      <p className="text-xs text-gray-500 mt-0.5">Multi-year commercial or residential long-term lease.</p>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2: Category & Specific Property Type */}
            {currentStep === 2 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 2: Property Category and Layout</h3>
                  <p className="text-xs text-gray-500">Select the asset category and specific property type layout.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { key: 'residential', label: 'Residential', icon: Home, desc: 'Apartments, Houses, Villas, Studios' },
                    { key: 'commercial', label: 'Commercial', icon: Briefcase, desc: 'Offices, Shops, Showrooms' },
                    { key: 'land', label: 'Land / Plot', icon: TreePine, desc: 'Residential Plots & Commercial Land' },
                    { key: 'other', label: 'Other / Industrial', icon: Building2, desc: 'Warehouses, Farmhouses, Guest Houses' },
                  ].map((cat) => {
                    const IconComp = cat.icon
                    const isSelected = formData.category === cat.key
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => {
                          const isNonBedroom = cat.key === 'land' || cat.key === 'commercial'
                          setFormData({
                            ...formData,
                            category: cat.key as any,
                            sub_category: availableSubCategories[cat.key][0],
                            bedrooms: isNonBedroom ? '' : formData.bedrooms,
                            bathrooms: isNonBedroom ? '' : formData.bathrooms,
                            furnishing: isNonBedroom ? 'any' : formData.furnishing,
                          })
                        }}
                        className={`p-4 rounded-2xl border-2 text-left transition-all space-y-2 cursor-pointer ${
                          isSelected
                            ? 'border-[#10B981] bg-emerald-50/50 shadow-xs ring-2 ring-[#10B981]/20'
                            : 'border-gray-200 hover:border-gray-300 bg-white'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isSelected ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'}`}>
                          <IconComp className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="block font-bold text-sm text-[#0F2D4A]">{cat.label}</span>
                          <span className="text-[11px] text-gray-500">{cat.desc}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div className="space-y-2 pt-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Select Specific Layout / Property Type:
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(availableSubCategories[formData.category] || []).map((sub) => {
                      const isSubSelected = formData.sub_category === sub
                      return (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => setFormData({ ...formData, sub_category: sub })}
                          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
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

            {/* STEP 3: Location */}
            {currentStep === 3 && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 3: Where do you want the property to be located?</h3>
                  <p className="text-xs text-gray-500">Provide your target city and preferred area or locality.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Target City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleNextStep()
                        }
                      }}
                      placeholder="e.g. Chennai, Bangalore, Coimbatore, Hyderabad"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                        Area / Locality (Optional)
                      </label>
                      {formData.locality ? (
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, locality: '' })}
                          className="text-[11px] text-gray-400 hover:text-gray-700 underline"
                        >
                          Clear
                        </button>
                      ) : (
                        <span className="text-[10px] text-gray-400 font-semibold">Any area in city</span>
                      )}
                    </div>
                    <input
                      type="text"
                      value={formData.locality}
                      onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleNextStep()
                        }
                      }}
                      placeholder="e.g. Adyar, Indiranagar, Whitefield, Anna Nagar"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end">
                  {!formData.locality && (
                    <button
                      type="button"
                      onClick={handleNextStep}
                      className="text-xs text-[#10B981] hover:underline font-bold flex items-center gap-1"
                    >
                      Skip locality & continue <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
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
                      ? 'Specify your target monthly rental budget in Indian Rupees (₹/month).'
                      : formData.transaction_type === 'lease'
                      ? 'Specify your target annual lease budget in Indian Rupees (₹/year).'
                      : 'Specify your target outright purchase budget in Indian Rupees (₹ total).'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                      Minimum Budget (₹) <span className="text-gray-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="number"
                      value={formData.min_budget}
                      onChange={(e) => setFormData({ ...formData, min_budget: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleNextStep()
                        }
                      }}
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
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleNextStep()
                        }
                      }}
                      placeholder="e.g. 40000"
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                </div>

                {formData.max_budget && (
                  <p className="text-xs text-gray-500 bg-slate-50 p-3 rounded-xl border border-gray-200">
                    Target maximum: <strong className="text-[#0F2D4A]">₹ {Number(formData.max_budget).toLocaleString('en-IN')}</strong>
                    {formData.transaction_type === 'rent' && ' per month'}
                    {formData.transaction_type === 'lease' && ' per year'}
                    {formData.transaction_type === 'buy' && ' total'}
                  </p>
                )}
              </div>
            )}

            {/* STEP 5: Additional Requirements (Bedrooms, Bathrooms, Area, Furnishing, Amenities) */}
            {currentStep === 5 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-[#0F2D4A]">Step 5: Additional Requirements & Preferences</h3>
                  <p className="text-xs text-gray-500">
                    Configure bedrooms, layout size, parking, furnishing, and desired amenities.
                  </p>
                </div>

                {formData.category === 'residential' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Bedrooms (BHK)
                      </label>
                      <select
                        value={formData.bedrooms}
                        onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:outline-none cursor-pointer"
                      >
                        <option value="">Any BHK (Optional)</option>
                        <option value="1">1 BHK</option>
                        <option value="2">2 BHK</option>
                        <option value="3">3 BHK</option>
                        <option value="4">4+ BHK</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
                        Bathrooms
                      </label>
                      <select
                        value={formData.bathrooms}
                        onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                        className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:outline-none cursor-pointer"
                      >
                        <option value="">Any Bathrooms (Optional)</option>
                        <option value="1">1 Bathroom</option>
                        <option value="2">2 Bathrooms</option>
                        <option value="3">3+ Bathrooms</option>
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
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            handleNextStep()
                          }
                        }}
                        placeholder="e.g. 1000"
                        className="w-full bg-gray-50 border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-medium focus:ring-2 focus:ring-[#10B981] focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider">
                    Select Preferred Amenities (Optional):
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {commonAmenities.map((amenity) => {
                      const isChecked = formData.amenities.includes(amenity)
                      return (
                        <button
                          key={amenity}
                          type="button"
                          onClick={() => toggleAmenity(amenity)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all flex items-center gap-1.5 cursor-pointer ${
                            isChecked
                              ? 'bg-emerald-50 border-[#10B981] text-[#0F2D4A] font-bold shadow-2xs'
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

            {/* STEP 6: Review & Set Mandatory vs Flexible Constraints */}
            {currentStep === 6 && (
              <div className="space-y-6 animate-in fade-in duration-200">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="w-5 h-5 text-[#10B981]" />
                    <h3 className="text-lg font-bold text-[#0F2D4A]">Step 6: Review Requirements & Search Constraints</h3>
                  </div>
                  <p className="text-xs text-gray-500">
                    Review your answers before searching. Identify which requirements are strict invariants and which are flexible.
                  </p>
                </div>

                {/* Structured Review Card */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 space-y-3 text-xs">
                  <h4 className="font-extrabold text-[#0F2D4A] flex items-center justify-between">
                    <span>Summary of Your Requirements:</span>
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="text-[#10B981] hover:underline font-bold flex items-center gap-1 text-[11px]"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit Answers
                    </button>
                  </h4>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-gray-200/80">
                    <div>
                      <span className="text-gray-400 block font-semibold text-[10px] uppercase">Transaction</span>
                      <span className="font-bold text-[#0F2D4A] capitalize">{formData.transaction_type}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block font-semibold text-[10px] uppercase">Type</span>
                      <span className="font-bold text-[#0F2D4A]">{formData.sub_category}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block font-semibold text-[10px] uppercase">Location</span>
                      <span className="font-bold text-[#0F2D4A]">{formData.city}{formData.locality ? `, ${formData.locality}` : ''}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block font-semibold text-[10px] uppercase">Budget Range</span>
                      <span className="font-bold text-[#0F2D4A]">
                        {formData.min_budget ? `₹${Number(formData.min_budget).toLocaleString()} - ` : 'Up to '}
                        ₹{Number(formData.max_budget).toLocaleString()}
                      </span>
                    </div>
                    {formData.category === 'residential' && (
                      <div>
                        <span className="text-gray-400 block font-semibold text-[10px] uppercase">Bedrooms</span>
                        <span className="font-bold text-[#0F2D4A]">{formData.bedrooms} BHK</span>
                      </div>
                    )}
                    <div>
                      <span className="text-gray-400 block font-semibold text-[10px] uppercase">Amenities</span>
                      <span className="font-bold text-[#0F2D4A]">{formData.amenities.length} selected</span>
                    </div>
                  </div>
                </div>

                {/* Mandatory vs Flexible Controls */}
                <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-gray-200 text-xs">
                  <h4 className="font-bold text-[#0F2D4A]">Set Preference Strictness:</h4>
                  
                  {/* Location Constraint */}
                  <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Location Requirement ({formData.city})</span>
                      <span className="text-gray-500 text-[11px]">Must the property be strictly located in this city?</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_location: true })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          formData.mandatory_location ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        Mandatory
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_location: false })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          !formData.mandatory_location ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        Flexible
                      </button>
                    </div>
                  </div>

                  {/* Budget Constraint */}
                  <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                    <div>
                      <span className="font-bold text-[#0F2D4A] block">Budget Limit (₹ {Number(formData.max_budget).toLocaleString('en-IN')})</span>
                      <span className="text-gray-500 text-[11px]">Should we suggest properties up to 10% above budget if they match well?</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_budget: true })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          formData.mandatory_budget ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        Strict
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, mandatory_budget: false })}
                        className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                          !formData.mandatory_budget ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        Flexible (+10%)
                      </button>
                    </div>
                  </div>

                  {/* Bedroom Constraint */}
                  {formData.category === 'residential' && (
                    <div className="flex items-center justify-between p-3 bg-white rounded-xl border border-gray-200 shadow-2xs">
                      <div>
                        <span className="font-bold text-[#0F2D4A] block">Bedrooms ({formData.bedrooms} BHK)</span>
                        <span className="text-gray-500 text-[11px]">Strict bedroom count or permit &plusmn;1 BHK flexible comparison?</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, mandatory_bedrooms: true })}
                          className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                            formData.mandatory_bedrooms ? 'bg-[#0F2D4A] text-white' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          Mandatory
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, mandatory_bedrooms: false })}
                          className={`px-3 py-1 rounded-lg font-bold text-xs cursor-pointer ${
                            !formData.mandatory_bedrooms ? 'bg-[#10B981] text-white' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          Flexible (&plusmn;1)
                        </button>
                      </div>
                    </div>
                  )}

                </div>
              </div>
            )}

            {/* ERROR AND VALIDATION BANNERS */}
            {stepValidationMsg && (
              <div className="p-3 bg-amber-50 text-amber-800 rounded-xl border border-amber-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                <span>{stepValidationMsg}</span>
              </div>
            )}

            {searchError && (
              <div className="p-3 bg-rose-50 text-rose-700 rounded-xl border border-rose-200 text-xs flex items-center gap-2">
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
                  onClick={handlePrevStep}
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
                  onClick={handleNextStep}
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
                  {isSearching ? 'Executing WSM Matching Engine...' : 'Find Matching Properties'}
                </Button>
              )}
            </div>

          </div>
        ) : (
          /* ==================================================== */
          /* VIEW 2: RANKED RECOMMENDATION RESULTS                */
          /* ==================================================== */
          <div className="space-y-6">
            
            {/* Top Bar: Search Summary, Extracted Criteria & Edit Preferences */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant={hasExactMatch ? 'mint' : 'warning'} className="font-bold">
                    {results.length} Exact • {strongMatches.length} Strong • {relatedAlternatives.length} Alternatives
                  </Badge>
                  <span className="text-xs font-semibold text-gray-600">
                    {[
                      extractedInfo?.property_type || extractedInfo?.category || formData.sub_category,
                      extractedInfo?.transaction_type || formData.transaction_type,
                      extractedInfo?.city || formData.city,
                      extractedInfo?.max_budget
                        ? `≤ ₹${Number(extractedInfo.max_budget).toLocaleString('en-IN')}`
                        : null,
                      extractedInfo?.bedrooms ? `${extractedInfo.bedrooms} BHK` : null,
                      extractedInfo?.intended_use ? `Use: ${extractedInfo.intended_use}` : null,
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </span>
                </div>
                {extractedInfo?.missingHints && extractedInfo.missingHints.length > 0 && (
                  <p className="text-[11px] text-amber-700 font-medium">
                    Optional refinement: add {extractedInfo.missingHints.join(', ')} to narrow results further.
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setHasSearched(false)
                    setCurrentStep(1)
                  }}
                  className="font-bold text-xs"
                >
                  Modify Requirements
                </Button>

                <Button
                  variant="primary"
                  size="sm"
                  disabled={savedReqSuccess}
                  onClick={handleSaveRequirementToProfile}
                  className="font-bold text-xs gap-1"
                >
                  {savedReqSuccess ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5 text-[#10B981]" />}
                  {savedReqSuccess ? 'Saved to Profile' : 'Save Requirement'}
                </Button>
              </div>
            </div>

            {/* NO EXACT MATCH NOTICE + EXPLICIT ALTERNATIVES CONSENT */}
            {!hasExactMatch && noExactMatchMessage && (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5 text-amber-900">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">No Exact Match Currently Available</p>
                    <p className="text-amber-800 mt-0.5">{noExactMatchMessage}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {relatedAlternatives.length > 0 && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowAlternatives((prev) => !prev)}
                      className="font-bold"
                    >
                      {showAlternatives
                        ? 'Hide Alternatives'
                        : `View ${relatedAlternatives.length} Same-Category Alternative${relatedAlternatives.length === 1 ? '' : 's'}`}
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setHasSearched(false)}
                    className="font-bold bg-white"
                  >
                    Adjust Search
                  </Button>
                </div>
              </div>
            )}

            {/* TIERED PROPERTY CARDS HELPER (Alternatives hidden unless explicitly opted in) */}
            {[
              { key: 'exact', label: 'Exact Matches', items: results, badgeClass: 'bg-emerald-600 text-white' },
              { key: 'strong', label: 'Close Matches (Same Category)', items: strongMatches, badgeClass: 'bg-teal-600 text-white' },
              ...(showAlternatives
                ? [{ key: 'alt', label: 'Related Alternatives (Same Category Only — Opt-In)', items: relatedAlternatives, badgeClass: 'bg-amber-600 text-white' }]
                : []),
            ]
              .filter((section) => section.items.length > 0)
              .map((section) => (
                <div key={section.key} className="space-y-3">
                  <h4 className="text-sm font-extrabold text-[#0F2D4A] flex items-center gap-2">
                    <span>{section.label}</span>
                    <Badge variant="neutral">{section.items.length}</Badge>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {section.items.map((rec) => {
                      const prop = rec.property
                      const score = Math.round(rec.score || 0)
                      const feedback = feedbackState[prop.id]
                      const specParts = [
                        typeof prop.bedrooms === 'number' && prop.bedrooms > 0 ? `${prop.bedrooms} Bed` : null,
                        typeof prop.bathrooms === 'number' && prop.bathrooms > 0 ? `${prop.bathrooms} Bath` : null,
                        typeof prop.area_sqft === 'number' && prop.area_sqft > 0
                          ? `${prop.area_sqft.toLocaleString('en-IN')} sq.ft`
                          : null,
                        prop.furnishing || null,
                        prop.parking || null,
                      ].filter(Boolean)

                      return (
                        <Card
                          key={`${section.key}-${prop.id}`}
                          className="border-gray-200 shadow-xs flex flex-col justify-between overflow-hidden group hover:border-[#10B981] transition-all"
                        >
                          <div>
                            <div className="relative h-48 bg-slate-100 overflow-hidden">
                                {(() => {
                                const fallbackImg = getCategoryFallbackImage(prop.category, prop.sub_category)
                                const hasImg = Boolean(prop.image_url && prop.image_url.trim())
                                const isFallback = !hasImg || Boolean(failedWizardImgs[prop.id])
                                const coverSrc = isFallback ? fallbackImg : prop.image_url
                                return (
                                  <>
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={coverSrc}
                                      alt={prop.title}
                                      loading="lazy"
                                      decoding="async"
                                      onError={() =>
                                        setFailedWizardImgs((prev) => ({ ...prev, [prop.id]: true }))
                                      }
                                      className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                                    />
                                    {isFallback && (
                                      <span className="absolute top-3 right-3 bg-slate-900/80 text-slate-200 px-2 py-0.5 rounded-md text-[10px] font-semibold">
                                        Fallback Preview
                                      </span>
                                    )}
                                  </>
                                )
                              })()}
                              <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                                <span className={`${section.badgeClass} px-2.5 py-1 rounded-full text-[10px] font-black shadow-xs`}>
                                  {score}% {section.key === 'exact' ? 'Exact' : section.key === 'strong' ? 'Strong' : 'Alternative'}
                                </span>
                                {!prop.is_demo && (
                                  <span className="bg-[#0F2D4A]/90 text-white px-2.5 py-1 rounded-full text-[10px] font-extrabold">
                                    {prop.verification_stage === 'approved' ? 'Verified' : 'Owner Listed'}
                                  </span>
                                )}
                              </div>
                              <div className="absolute bottom-3 right-3 bg-white/95 px-2.5 py-1 rounded-full text-xs font-extrabold text-[#0F2D4A] shadow-xs">
                                ₹ {Number(prop.price).toLocaleString('en-IN')}
                                {prop.listing_type === 'rent' && <span className="text-[10px] text-gray-500 font-normal"> / mo</span>}
                                {prop.listing_type === 'lease' && <span className="text-[10px] text-gray-500 font-normal"> / yr</span>}
                              </div>
                            </div>

                            <CardHeader className="p-4 space-y-1">
                              <div className="flex items-center gap-1.5 text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                <span>{prop.category}</span> • <span>{prop.sub_category || 'Property'}</span> •{' '}
                                <span className="text-[#10B981]">For {prop.listing_type}</span>
                              </div>
                              <CardTitle className="text-base font-extrabold text-[#0F2D4A] line-clamp-1">
                                {prop.title}
                              </CardTitle>
                              <p className="text-xs text-gray-500 flex items-center gap-1 line-clamp-1">
                                <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                {prop.locality ? `${prop.locality}, ` : ''}
                                {prop.city}
                              </p>
                              {specParts.length > 0 && (
                                <p className="text-[11px] font-semibold text-slate-600 pt-1">
                                  {specParts.join(' • ')}
                                </p>
                              )}
                            </CardHeader>

                            <CardContent className="px-4 pb-2 space-y-2 text-xs">
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200/80 space-y-1.5 text-[11px]">
                                <div className="font-bold text-[#0F2D4A] flex items-center gap-1">
                                  <Info className="w-3.5 h-3.5 text-[#10B981]" />
                                  {section.key === 'alt' ? 'Why suggested & differences:' : 'Matching Explanation:'}
                                </div>
                                <p className="text-gray-700">{rec.explanation}</p>
                                {Array.isArray(rec.matchedReasons) && rec.matchedReasons.length > 0 && (
                                  <p className="text-emerald-700 font-medium text-[10px]">
                                    Matched: {rec.matchedReasons.slice(0, 4).join(' • ')}
                                  </p>
                                )}
                                {Array.isArray(rec.differences) && rec.differences.length > 0 && (
                                  <p className="text-amber-700 font-medium text-[10px]">
                                    Difference: {rec.differences.slice(0, 2).join(' • ')}
                                  </p>
                                )}
                                {Array.isArray(rec.missingOrUnconfirmed) && rec.missingOrUnconfirmed.length > 0 && (
                                  <p className="text-slate-500 text-[10px]">
                                    Unconfirmed: {rec.missingOrUnconfirmed[0]}
                                  </p>
                                )}
                              </div>
                            </CardContent>
                          </div>

                          <div className="p-4 pt-2 border-t border-gray-100 space-y-2.5">
                            <div className="grid grid-cols-2 gap-2">
                              <Link
                                href={`/property/${prop.id}`}
                                className={buttonVariants({ variant: 'outline', size: 'sm', className: 'w-full font-bold text-xs' })}
                              >
                                View Details
                              </Link>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setInquiryProperty(prop)}
                                className="w-full font-bold text-xs gap-1"
                              >
                                <MessageSquare className="w-3.5 h-3.5" /> Send Inquiry
                              </Button>
                            </div>

                            <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-100/80">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => handleSaveFavorite(prop.id)}
                                  className="text-gray-500 hover:text-rose-600 transition-colors p-1 cursor-pointer"
                                  title="Save to favorites"
                                >
                                  <Heart className="w-4 h-4" />
                                </button>
                                {onCompareAdd && (
                                  <button
                                    onClick={() => onCompareAdd(prop)}
                                    className="text-[11px] text-gray-500 hover:text-[#0F2D4A] font-semibold cursor-pointer"
                                  >
                                    + Compare
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                {feedback?.submitted ? (
                                  <span className="text-[10px] text-[#10B981] font-bold">Feedback Recorded ✓</span>
                                ) : (
                                  <>
                                    <span className="text-[10px] text-gray-400">Relevant?</span>
                                    <button
                                      onClick={() => handleFeedback(prop.id, score, true)}
                                      className="p-1 rounded-md text-gray-400 hover:text-[#10B981] hover:bg-emerald-50 transition-colors cursor-pointer"
                                      title="Relevant match"
                                    >
                                      <ThumbsUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleFeedback(prop.id, score, false, 'other')}
                                      className="p-1 rounded-md text-gray-400 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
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
                </div>
              ))}

            {results.length === 0 && strongMatches.length === 0 && relatedAlternatives.length === 0 && (
              <div className="bg-slate-50 p-8 rounded-3xl border border-gray-200 text-center space-y-4 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">No Matching Properties Available</h3>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    {noExactMatchMessage ||
                      'We could not find published properties matching your current filters. Adjust your requirements and try again.'}
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setHasSearched(false)}
                  className="font-bold"
                >
                  Modify Requirements & Search Again
                </Button>
              </div>
            )}

          </div>
        )}

      </div>

      {/* FORMAL INQUIRY MODAL TRIGGERED FROM RESULT CARDS */}
      {inquiryProperty && (
        <InquiryModal
          isOpen={!!inquiryProperty}
          onClose={() => setInquiryProperty(null)}
          propertyId={inquiryProperty.id}
          propertyTitle={inquiryProperty.title}
          ownerName={inquiryProperty.owner_name || 'Property Owner'}
        />
      )}

    </div>
  )
}
