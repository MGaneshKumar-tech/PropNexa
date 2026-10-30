'use client'

import React, { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { 
  Building2, 
  MapPin, 
  IndianRupee, 
  CheckCircle2, 
  Upload, 
  ArrowLeft, 
  ArrowRight, 
  ShieldCheck, 
  Sparkles,
  FileCheck2,
  AlertCircle,
  Check,
  Loader2
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'
import { uploadPropertyImage, uploadOwnershipDocument } from '@/lib/supabase/storage'

function CreateListingWizard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams?.get('edit')

  const [currentStep, setCurrentStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [uploadStatusText, setUploadStatusText] = useState<string>('')
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null)

  // Real file objects
  const [imageFiles, setImageFiles] = useState<File[]>([])
  const [documentFiles, setDocumentFiles] = useState<File[]>([])

  // AI Valuation State
  const [aiValuation, setAiValuation] = useState<{
    point: number
    min: number
    max: number
    confidence: number
    factors: string[]
  } | null>(null)
  const [isCalculatingValuation, setIsCalculatingValuation] = useState(false)

  // Form State
  const [formData, setFormData] = useState({
    title: '',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    description: '',
    address: '',
    locality: '',
    city: 'Chennai',
    state: 'Tamil Nadu',
    pincode: '',
    landmark: '',
    bedrooms: '2',
    bathrooms: '2',
    area_sqft: '',
    carpet_area: '',
    floor: '2',
    total_floors: '5',
    furnishing: 'semi-furnished',
    price: '',
    security_deposit: '',
    maintenance: '',
    is_negotiable: false,
    lease_duration: '11 Months',
    amenities: ['Power Backup', 'Covered Car Parking', 'Security Guard'] as string[],
    imagesUploaded: [] as string[],
    documentsUploaded: [] as string[],
  })

  // Load existing property data if in edit mode
  useEffect(() => {
    async function loadEditProperty() {
      if (!editId) return
      try {
        const supabase = createClient()
        const { data: prop, error } = await supabase
          .from('properties')
          .select('*')
          .eq('id', editId)
          .single()

        if (prop) {
          setFormData({
            title: prop.title || '',
            category: prop.category || 'residential',
            sub_category: prop.sub_category || 'Apartment',
            listing_type: prop.listing_type || 'rent',
            description: prop.description || '',
            address: prop.address || '',
            locality: prop.locality || '',
            city: prop.city || 'Chennai',
            state: prop.state || 'Tamil Nadu',
            pincode: prop.pincode || '',
            landmark: '',
            bedrooms: String(prop.bedrooms || '2'),
            bathrooms: String(prop.bathrooms || '2'),
            area_sqft: String(prop.area_sqft || ''),
            carpet_area: '',
            floor: '2',
            total_floors: '5',
            furnishing: 'semi-furnished',
            price: String(prop.price || ''),
            security_deposit: String(prop.security_deposit || ''),
            maintenance: '',
            is_negotiable: false,
            lease_duration: '11 Months',
            amenities: Array.isArray(prop.amenities) ? prop.amenities : ['Power Backup'],
            imagesUploaded: [],
            documentsUploaded: [],
          })
          setCreatedPropertyId(prop.id)
        }
      } catch (err) {
        console.error('Failed to load listing for edit:', err)
      }
    }
    loadEditProperty()
  }, [editId])

  const totalSteps = 8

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

  const handleNext = () => {
    if (currentStep < totalSteps) setCurrentStep(currentStep + 1)
  }

  const handlePrev = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)
    setIsSubmitting(true)
    setUploadStatusText('Saving listing details to database...')

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setSubmitError('You must be signed in as a verified property owner to create a listing.')
        setIsSubmitting(false)
        return
      }

      const numericPrice = parseFloat(formData.price) || 25000
      const numericArea = parseInt(formData.area_sqft) || 1000

      const propertyRecord = {
        owner_id: user.id,
        title: formData.title.trim() || 'Untitled Property Listing',
        description: formData.description.trim() || 'Verified property listing on PropNexa platform.',
        category: formData.category === 'land' ? 'land' : formData.category === 'commercial' ? 'commercial' : 'residential',
        sub_category: formData.sub_category || 'Apartment',
        listing_type: formData.listing_type || 'rent',
        price: numericPrice,
        security_deposit: parseFloat(formData.security_deposit) || 0,
        area_sqft: numericArea,
        bedrooms: parseInt(formData.bedrooms) || 0,
        bathrooms: parseInt(formData.bathrooms) || 0,
        address: formData.address.trim() || `${formData.city}, ${formData.state}`,
        locality: formData.locality.trim() || formData.city || 'Central',
        city: formData.city || 'Chennai',
        state: formData.state || 'Tamil Nadu',
        pincode: formData.pincode.trim() || '600001',
        amenities: formData.amenities,
        verification_stage: 'evidence_submitted',
        status: 'under_review',
        estimated_rent_min: Math.round(numericPrice * 0.94),
        estimated_rent_max: Math.round(numericPrice * 1.06),
      }

      let targetPropId = editId

      if (editId) {
        // Edit existing listing
        const { error: updateErr } = await supabase
          .from('properties')
          .update(propertyRecord)
          .eq('id', editId)
          .eq('owner_id', user.id)

        if (updateErr) throw new Error(updateErr.message)
      } else {
        // Create new listing
        const { data: insertedProp, error: insertErr } = await supabase
          .from('properties')
          .insert(propertyRecord)
          .select('id')
          .single()

        if (insertErr) throw new Error(insertErr.message)
        if (!insertedProp) throw new Error('Failed to generate listing ID')
        targetPropId = insertedProp.id
      }

      setCreatedPropertyId(targetPropId)

      // Upload actual property images to Supabase Storage bucket 'property-images'
      if (imageFiles.length > 0 && targetPropId) {
        setUploadStatusText(`Uploading ${imageFiles.length} photo(s) to public storage...`)
        for (let i = 0; i < imageFiles.length; i++) {
          const file = imageFiles[i]
          const uploadRes = await uploadPropertyImage(file, user.id, targetPropId)
          if (uploadRes.url) {
            await supabase.from('property_images').insert({
              property_id: targetPropId,
              image_url: uploadRes.url,
              is_primary: i === 0,
              display_order: i,
            })
          }
        }
      }

      // Upload actual ownership evidence documents to private bucket 'ownership-documents'
      if (documentFiles.length > 0 && targetPropId) {
        setUploadStatusText(`Uploading ${documentFiles.length} deed document(s) to private storage...`)
        for (const file of documentFiles) {
          const lowerName = file.name.toLowerCase()
          const docType = lowerName.includes('patta') 
            ? 'patta' 
            : lowerName.includes('ec') 
            ? 'ec' 
            : lowerName.includes('tax')
            ? 'tax_receipt'
            : 'sale_deed'

          const uploadRes = await uploadOwnershipDocument(file, user.id, targetPropId)
          if (uploadRes.path) {
            await supabase.from('property_documents').insert({
              property_id: targetPropId,
              owner_id: user.id,
              document_type: docType,
              document_url: uploadRes.path,
              verification_status: 'pending',
              notes: `Original file: ${file.name}`,
            })
          }
        }
      }

      // Trigger automated algorithmic duplicate check (Weighted Attribute Similarity + Jaccard Index)
      let dupRiskScore = 0.0
      let adminNote = 'Owner-submitted listing details.'
      try {
        setUploadStatusText('Running algorithmic duplicate & similarity check...')
        const dupRes = await fetch('/api/similarity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            property: {
              id: targetPropId,
              title: propertyRecord.title,
              locality: propertyRecord.locality,
              city: propertyRecord.city,
              price: propertyRecord.price,
              area_sqft: propertyRecord.area_sqft,
              bedrooms: propertyRecord.bedrooms,
              amenities: propertyRecord.amenities,
              category: propertyRecord.category,
              transaction_type: propertyRecord.listing_type,
            },
            threshold: 80,
          }),
        })
        if (dupRes.ok) {
          const dupData = await dupRes.json()
          dupRiskScore = (dupData.highest_similarity || 0) / 100
          if (dupData.is_duplicate_suspected) {
            adminNote = `[Potential Duplicate Flag] High similarity (${dupData.highest_similarity}%) detected with existing listing.`
          }
        }
      } catch {
        // Fallback gracefully
      }

      // Insert verification review record
      await supabase.from('verification_reviews').insert({
        property_id: targetPropId,
        status: 'evidence_submitted',
        duplicate_risk_score: dupRiskScore,
        admin_notes: adminNote,
      })

      // Send owner notification
      await supabase.from('notifications').insert({
        user_id: user.id,
        title: 'Listing Information Submitted',
        message: `Your property listing "${propertyRecord.title}" has been submitted and queued for review.`,
        link: `/property/${targetPropId}`,
        type: 'info',
      })

      setSubmitted(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save property listing'
      setSubmitError(msg)
    } finally {
      setIsSubmitting(false)
      setUploadStatusText('')
    }
  }


  const availableAmenities = [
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
    'Club House',
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Navigation Breadcrumb & Back Link */}
        <div className="flex items-center justify-between">
          <Link href="/owner" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#10B981] transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Owner Dashboard
          </Link>
          <Badge variant="mint" className="gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> 5-Tier Verification Wizard
          </Badge>
        </div>

        {!submitted ? (
          <div className="space-y-6">
            
            {/* Wizard Header & Progress Bar */}
            <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white">List Your Property</h1>
                  <p className="text-xs sm:text-sm text-slate-300">
                    Step {currentStep} of {totalSteps}: {
                      [
                        'Basic Information',
                        'Location Details',
                        'Specifications & Layout',
                        'Financials & Pricing',
                        'Amenities & Facilities',
                        'Property Photos',
                        'Ownership Evidence Documents',
                        'Review & Final Submission',
                      ][currentStep - 1]
                    }
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xs text-[#10B981] font-bold">Progress {Math.round((currentStep / totalSteps) * 100)}%</span>
                </div>
              </div>

              {/* Progress bar */}
              <div className="w-full bg-slate-800 h-2.5 rounded-full overflow-hidden">
                <div
                  className="bg-[#10B981] h-full transition-all duration-300 rounded-full"
                  style={{ width: `${(currentStep / totalSteps) * 100}%` }}
                ></div>
              </div>

              {/* Step Pills */}
              <div className="hidden md:grid grid-cols-8 gap-1 pt-2">
                {Array.from({ length: totalSteps }).map((_, idx) => {
                  const stepNum = idx + 1
                  const isActive = stepNum === currentStep
                  const isDone = stepNum < currentStep
                  return (
                    <button
                      key={stepNum}
                      onClick={() => setCurrentStep(stepNum)}
                      className={`text-[10px] font-bold py-1.5 px-1 rounded-lg text-center transition-colors ${
                        isActive
                          ? 'bg-[#10B981] text-white'
                          : isDone
                          ? 'bg-slate-800 text-[#10B981]'
                          : 'bg-slate-800/60 text-slate-400'
                      }`}
                    >
                      Step {stepNum}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Form Step Cards */}
            <Card className="shadow-xs border-gray-200">
              <CardContent className="p-6 sm:p-8 space-y-6">
                
                {/* STEP 1: Basic Information */}
                {currentStep === 1 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <Building2 className="w-5 h-5 text-[#10B981]" /> 1. Basic Property Information
                    </h2>

                    <div className="space-y-4">
                      <div>
                        <Input
                          label="Property Title"
                          placeholder="e.g. Modern 3BHK Luxury Apartment with Sea View"
                          value={formData.title}
                          onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Category
                          </label>
                          <select
                            value={formData.category}
                            onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="residential">Residential</option>
                            <option value="commercial">Commercial</option>
                            <option value="land">Land & Plots</option>
                            <option value="industrial">Industrial</option>
                            <option value="warehouse">Warehouse</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Sub-Category
                          </label>
                          <select
                            value={formData.sub_category}
                            onChange={(e) => setFormData({ ...formData, sub_category: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="Apartment">Apartment / Flat</option>
                            <option value="House">Independent House / Villa</option>
                            <option value="Office">Commercial Office Space</option>
                            <option value="Shop">Retail Shop</option>
                            <option value="Plot">Residential Plot</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Listing Type
                          </label>
                          <select
                            value={formData.listing_type}
                            onChange={(e) => setFormData({ ...formData, listing_type: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="rent">For Rent</option>
                            <option value="lease">Long-term Lease</option>
                            <option value="sale">For Sale</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Property Description
                        </label>
                        <textarea
                          rows={4}
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          placeholder="Provide detailed description regarding ventilation, locality, fittings, accessibility..."
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        ></textarea>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: Location Details */}
                {currentStep === 2 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <MapPin className="w-5 h-5 text-[#10B981]" /> 2. Property Location & Address
                    </h2>

                    <div className="space-y-4">
                      <div>
                        <Input
                          label="Street Address / Door No."
                          placeholder="Door No 45, 2nd Main Road"
                          value={formData.address}
                          onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Input
                            label="Locality / Neighborhood"
                            placeholder="e.g. Adyar, Whitefield, Indiranagar, Anna Nagar"
                            value={formData.locality}
                            onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <Input
                            label="City"
                            placeholder="Chennai"
                            value={formData.city}
                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Input
                            label="State"
                            placeholder="Tamil Nadu"
                            value={formData.state}
                            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <Input
                            label="Pincode"
                            placeholder="600020"
                            value={formData.pincode}
                            onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <Input
                          label="Landmark (Optional)"
                          placeholder="Near Adyar Signal / Opp. City Hospital"
                          value={formData.landmark}
                          onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 3: Specifications */}
                {currentStep === 3 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <Building2 className="w-5 h-5 text-[#10B981]" /> 3. Property Specifications & Layout
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Input
                          label="Super Built-up Area (Sq.Ft)"
                          placeholder="e.g. 1850"
                          value={formData.area_sqft}
                          onChange={(e) => setFormData({ ...formData, area_sqft: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <Input
                          label="Carpet Area (Sq.Ft)"
                          placeholder="e.g. 1500"
                          value={formData.carpet_area}
                          onChange={(e) => setFormData({ ...formData, carpet_area: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Furnishing Status
                        </label>
                        <select
                          value={formData.furnishing}
                          onChange={(e) => setFormData({ ...formData, furnishing: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="unfurnished">Unfurnished</option>
                          <option value="semi-furnished">Semi-Furnished</option>
                          <option value="fully-furnished">Fully Furnished</option>
                        </select>
                      </div>
                    </div>

                    {formData.category === 'residential' && (
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pt-2">
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Bedrooms (BHK)
                          </label>
                          <select
                            value={formData.bedrooms}
                            onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="1">1 BHK</option>
                            <option value="2">2 BHK</option>
                            <option value="3">3 BHK</option>
                            <option value="4">4+ BHK</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Bathrooms
                          </label>
                          <select
                            value={formData.bathrooms}
                            onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                            <option value="4">4+</option>
                          </select>
                        </div>
                        <div>
                          <Input
                            label="Floor No."
                            placeholder="2"
                            value={formData.floor}
                            onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                          />
                        </div>
                        <div>
                          <Input
                            label="Total Floors"
                            placeholder="5"
                            value={formData.total_floors}
                            onChange={(e) => setFormData({ ...formData, total_floors: e.target.value })}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* STEP 4: Pricing */}
                {currentStep === 4 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <IndianRupee className="w-5 h-5 text-[#10B981]" /> 4. Financials & Pricing Structure
                    </h2>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Input
                          label={formData.listing_type === 'rent' ? 'Monthly Rent (₹)' : formData.listing_type === 'lease' ? 'Lease Amount / mo (₹)' : 'Expected Sale Price (₹)'}
                          placeholder="e.g. 45000"
                          value={formData.price}
                          onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                          required
                        />
                      </div>
                      <div>
                        <Input
                          label="Security Deposit (₹)"
                          placeholder="e.g. 150000"
                          value={formData.security_deposit}
                          onChange={(e) => setFormData({ ...formData, security_deposit: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          label="Monthly Maintenance (₹)"
                          placeholder="e.g. 3500"
                          value={formData.maintenance}
                          onChange={(e) => setFormData({ ...formData, maintenance: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 bg-slate-50 p-4 rounded-xl border border-gray-200">
                      <input
                        type="checkbox"
                        id="negotiable"
                        checked={formData.is_negotiable}
                        onChange={(e) => setFormData({ ...formData, is_negotiable: e.target.checked })}
                        className="w-4 h-4 text-[#10B981] focus:ring-[#10B981] rounded"
                      />
                      <label htmlFor="negotiable" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        Price is open to reasonable negotiation for verified tenants / buyers
                      </label>
                    </div>

                    {/* Algorithmic Pricing Benchmark Box */}
                    <div className="bg-[#0F2D4A] text-white p-5 rounded-2xl border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-[#10B981]" />
                          <h4 className="font-extrabold text-sm text-white">Algorithmic Pricing Benchmark (MCDM Decisional Baseline)</h4>
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isCalculatingValuation}
                          onClick={async () => {
                            setIsCalculatingValuation(true)
                            try {
                              const res = await fetch('/api/ml/predict-rent', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  area_sqft: Number(formData.area_sqft) || 1200,
                                  bedrooms: Number(formData.bedrooms) || 2,
                                  bathrooms: Number(formData.bathrooms) || 2,
                                  city: formData.city || 'Chennai',
                                  category: formData.category,
                                  transaction_type: formData.listing_type,
                                  amenities_count: formData.amenities.length,
                                }),
                              })
                              if (res.ok) {
                                const data = await res.json()
                                setAiValuation({
                                  point: data.estimated_rent_point || Math.round((data.estimated_rent_min + data.estimated_rent_max) / 2),
                                  min: data.estimated_rent_min,
                                  max: data.estimated_rent_max,
                                  confidence: data.confidence_score || 0.88,
                                  factors: data.explanatory_factors || [],
                                })
                              }
                            } catch (err) {
                              console.error('Valuation error:', err)
                            } finally {
                              setIsCalculatingValuation(false)
                            }
                          }}
                          className="font-bold text-xs"
                        >
                          {isCalculatingValuation ? 'Calculating...' : 'Calculate Fair Price'}
                        </Button>
                      </div>

                      {aiValuation ? (
                        <div className="space-y-3 pt-1">
                          <div className="flex items-baseline justify-between bg-slate-800/80 p-3 rounded-xl border border-slate-700">
                            <div>
                              <span className="text-[11px] text-slate-300 block">Suggested Valuation Band:</span>
                              <span className="text-xl font-extrabold text-[#10B981]">
                                ₹ {aiValuation.min.toLocaleString('en-IN')} – ₹ {aiValuation.max.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="font-bold text-xs bg-white text-[#0F2D4A] hover:bg-slate-100"
                              onClick={() => setFormData({ ...formData, price: String(aiValuation.point) })}
                            >
                              Apply ₹ {aiValuation.point.toLocaleString('en-IN')}
                            </Button>
                          </div>
                          <ul className="text-[11px] text-slate-300 space-y-1">
                            {aiValuation.factors.slice(0, 3).map((f, i) => (
                              <li key={i} className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] inline-block shrink-0" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-300">
                          Click above to evaluate municipal location rates, sqft density, and BHK distribution to estimate an optimal asking price.
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 5: Amenities */}
                {currentStep === 5 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <Sparkles className="w-5 h-5 text-[#10B981]" /> 5. Amenities & Feature Checklist
                    </h2>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {availableAmenities.map((item) => {
                        const isSelected = formData.amenities.includes(item)
                        return (
                          <button
                            key={item}
                            type="button"
                            onClick={() => toggleAmenity(item)}
                            className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${
                              isSelected
                                ? 'bg-emerald-50 border-[#10B981] text-[#0F2D4A] shadow-2xs'
                                : 'bg-white border-gray-200 text-gray-600 hover:bg-slate-50'
                            }`}
                          >
                            <span>{item}</span>
                            {isSelected && <Check className="w-4 h-4 text-[#10B981]" />}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* STEP 6: Photos Upload */}
                {currentStep === 6 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <Upload className="w-5 h-5 text-[#10B981]" /> 6. Property Photo Gallery Upload
                    </h2>

                    <FileUpload
                      label="Upload Property Photos (Exterior, Bedrooms, Living Room, Kitchen)"
                      accept=".jpg,.jpeg,.png,.webp"
                      multiple={true}
                      helperText="High resolution photos (Max 10MB each). Files will be uploaded to Supabase public storage."
                      onFilesSelected={(files) => {
                        setImageFiles((prev) => [...prev, ...files])
                        const names = files.map((f) => f.name)
                        setFormData((prev) => ({
                          ...prev,
                          imagesUploaded: [...prev.imagesUploaded, ...names],
                        }))
                      }}
                      existingFiles={formData.imagesUploaded}
                    />
                  </div>
                )}

                {/* STEP 7: Ownership Evidence Upload */}
                {currentStep === 7 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <ShieldCheck className="w-5 h-5 text-[#10B981]" /> 7. Title Evidence Document Upload (Patta / EC / Sale Deed)
                    </h2>

                    <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-2xl text-xs space-y-2">
                      <div className="flex items-center gap-2 text-[#0F2D4A] font-bold">
                        <ShieldCheck className="w-4 h-4 text-[#10B981]" /> PropNexa 5-Tier Verification Pipeline
                      </div>
                      <p className="text-gray-600 leading-relaxed">
                        Uploaded Patta certificates, Encumbrance Certificates (EC), and Sale Deeds are uploaded to private encrypted storage buckets. Documents undergo automated OCR cross-referencing and admin queue review before publication.
                      </p>
                    </div>

                    <FileUpload
                      label="Upload Title Evidence (Patta Certificate, EC, Registered Sale Deed, Property Tax Receipt)"
                      accept=".pdf,.png,.jpeg,.jpg"
                      multiple={true}
                      helperText="Stored in private, encrypted Supabase Storage buckets under PostgreSQL Row-Level Security."
                      onFilesSelected={(files) => {
                        setDocumentFiles((prev) => [...prev, ...files])
                        const names = files.map((f) => f.name)
                        setFormData((prev) => ({
                          ...prev,
                          documentsUploaded: [...prev.documentsUploaded, ...names],
                        }))
                      }}
                      existingFiles={formData.documentsUploaded}
                    />
                  </div>
                )}

                {/* STEP 8: Review & Submit */}
                {currentStep === 8 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <FileCheck2 className="w-5 h-5 text-[#10B981]" /> 8. Review Listing Summary
                    </h2>

                    <div className="bg-slate-50 p-6 rounded-2xl border border-gray-200 space-y-4 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Title</span>
                          <span className="font-extrabold text-[#0F2D4A] text-sm">{formData.title || 'Untitled Property'}</span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Category & Type</span>
                          <span className="font-bold text-gray-700 capitalize">{formData.category} • {formData.sub_category} ({formData.listing_type})</span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Location</span>
                          <span className="font-bold text-gray-700">{formData.address || 'Address'}, {formData.city}, {formData.state} - {formData.pincode}</span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Financials</span>
                          <span className="font-bold text-gray-700">₹ {formData.price || '0'} {formData.listing_type === 'rent' ? '/mo' : ''} (Deposit: ₹ {formData.security_deposit || '0'})</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200">
                        <span className="text-gray-400 uppercase font-bold block mb-1">Selected Amenities ({formData.amenities.length})</span>
                        <div className="flex flex-wrap gap-1.5">
                          {formData.amenities.map((item) => (
                            <Badge key={item} variant="mint">{item}</Badge>
                          ))}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200 grid grid-cols-2 gap-2 text-[11px] text-gray-500">
                        <div>Photos to upload: <span className="font-bold text-gray-700">{imageFiles.length || formData.imagesUploaded.length} file(s)</span></div>
                        <div>Title deeds to upload: <span className="font-bold text-gray-700">{documentFiles.length || formData.documentsUploaded.length} file(s)</span></div>
                      </div>
                    </div>

                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        Upon clicking &quot;Submit Property for Verification&quot;, your listing and uploaded deeds will be recorded in the PropNexa database under <strong>Stage 2: Evidence Submitted</strong>.
                      </span>
                    </div>

                    {submitError && (
                      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="flex justify-between items-center pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handlePrev}
                        disabled={isSubmitting}
                        className="font-bold"
                      >
                        <ArrowLeft className="w-4 h-4 mr-1" /> Previous Step
                      </Button>

                      <Button
                        type="button"
                        onClick={handleSubmit}
                        disabled={isSubmitting}
                        variant="primary"
                        size="lg"
                        className="font-bold gap-2 shadow-md w-full sm:w-auto"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>{uploadStatusText || 'Saving to Database...'}</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-5 h-5" /> 
                            <span>{editId ? 'Save & Update Property' : 'Submit Property for Verification'}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                )}

                {/* Bottom Navigation Controls for Steps 1-7 */}
                {currentStep < 8 && (
                  <div className="flex items-center justify-between pt-6 border-t border-gray-100">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handlePrev}
                      disabled={currentStep === 1 || isSubmitting}
                      className="font-bold"
                    >
                      <ArrowLeft className="w-4 h-4 mr-1" /> Previous Step
                    </Button>

                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleNext}
                      disabled={isSubmitting}
                      className="font-bold"
                    >
                      Next Step <ArrowRight className="w-4 h-4 ml-1" />
                    </Button>
                  </div>
                )}

              </CardContent>
            </Card>

          </div>
        ) : (
          /* Confirmation State */
          <Card className="border-emerald-200 bg-white shadow-lg text-center p-8 sm:p-12 space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <Badge variant="mint" className="mb-2">Stage 2: Evidence Submitted</Badge>
              <h2 className="text-2xl font-extrabold text-[#0F2D4A]">Listing Successfully Saved & Submitted</h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Your property listing <strong>&quot;{formData.title || 'New Property Listing'}&quot;</strong> has been recorded in the PropNexa PostgreSQL database and added to the administrative review queue.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 max-w-md mx-auto text-xs text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Record ID:</span>
                <span className="font-mono text-xs font-bold text-gray-800 truncate max-w-[200px]">
                  {createdPropertyId || 'Pending'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Moderation Status:</span>
                <span className="font-bold text-amber-600">Stage 2: Evidence Submitted</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Next Action:</span>
                <span className="font-bold text-gray-800">Admin Title Audit & OCR Review</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              {createdPropertyId && (
                <Link href={`/property/${createdPropertyId}`}>
                  <Button variant="secondary" className="font-bold">
                    View Created Listing
                  </Button>
                </Link>
              )}
              <Link href="/owner">
                <Button variant="primary" className="font-bold">
                  Return to Owner Dashboard
                </Button>
              </Link>
              <Button
                variant="outline"
                onClick={() => {
                  setSubmitted(false)
                  setCurrentStep(1)
                }}
                className="font-bold"
              >
                Create Another Listing
              </Button>
            </div>
          </Card>
        )}

      </main>

      <Footer />
    </div>
  )
}

export default function CreateListingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB] text-xs text-gray-500 gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
        <span>Loading Wizard...</span>
      </div>
    }>
      <CreateListingWizard />
    </Suspense>
  )
}
