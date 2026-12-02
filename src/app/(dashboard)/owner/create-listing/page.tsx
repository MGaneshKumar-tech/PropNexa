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
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'
import {
  uploadPropertyImage,
  uploadPropertyVideo,
  uploadOwnershipDocument,
  deletePropertyMediaObject,
  isVideoUrl,
} from '@/lib/supabase/storage'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'

function CreateListingWizard() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams?.get('edit')
  const portalSession = usePortalSession()
  const hasServerOwnerSession = portalSession?.role === 'owner' && Boolean(portalSession.userId)

  const [isLoadingPage, setIsLoadingPage] = useState(!hasServerOwnerSession || Boolean(editId))
  const [currentStep, setCurrentStep] = useState(1)
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [uploadStatusText, setUploadStatusText] = useState<string>('')
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null)

  // Real file objects & existing DB media
  const [imageFiles, setImageFiles] = useState<Array<{ file: File; previewUrl: string }>>([])
  const [videoFiles, setVideoFiles] = useState<Array<{ file: File; previewUrl: string }>>([])
  const [documentFiles, setDocumentFiles] = useState<File[]>([])
  const [existingImages, setExistingImages] = useState<Array<{ id: string; image_url: string; is_primary?: boolean }>>([])
  const [existingVideos, setExistingVideos] = useState<Array<{ id: string; image_url: string }>>([])
  const [coverSelection, setCoverSelection] = useState<
    | { kind: 'existing'; id: string }
    | { kind: 'new'; index: number }
    | null
  >(null)
  const [existingVerificationStage, setExistingVerificationStage] = useState<string | null>(null)
  const [existingStatus, setExistingStatus] = useState<string | null>(null)
  const [savedAsDraft, setSavedAsDraft] = useState(false)

  // OCR Analysis State
  const [surveyNumber, setSurveyNumber] = useState('')
  const [ocrAnalysis, setOcrAnalysis] = useState<any | null>(null)
  const [isAnalyzingOcr, setIsAnalyzingOcr] = useState(false)
  const [ocrError, setOcrError] = useState<string | null>(null)

  // AI Valuation State
  const [aiValuation, setAiValuation] = useState<{
    point: number
    min: number
    max: number
    confidence: number
    factors: string[]
  } | null>(null)
  const [valuationError, setValuationError] = useState<string | null>(null)
  const [isCalculatingValuation, setIsCalculatingValuation] = useState(false)

  // Form State (optional attributes remain blank unless explicitly supplied by the owner)
  const [formData, setFormData] = useState({
    title: '',
    category: 'residential',
    sub_category: 'Apartment',
    listing_type: 'rent',
    description: '',
    address: '',
    locality: '',
    city: '',
    state: '',
    pincode: '',
    landmark: '',
    bedrooms: '',
    bathrooms: '',
    area_sqft: '',
    carpet_area: '',
    floor: '',
    total_floors: '',
    balconies: '',
    furnishing: '',
    parking: '',
    building_age: '',
    price: '',
    security_deposit: '',
    maintenance: '',
    is_negotiable: false,
    lease_duration: '',
    amenities: [] as string[],
    imagesUploaded: [] as string[],
    documentsUploaded: [] as string[],
  })

  // Verify owner role and load existing property data if in edit mode
  useEffect(() => {
    async function initAndLoadEdit() {
      if (hasServerOwnerSession && !editId) {
        setIsLoadingPage(false)
        return
      }
      setIsLoadingPage(true)
      try {
        const supabase = createClient()
        let resolvedUserId = hasServerOwnerSession ? portalSession!.userId : null

        if (!resolvedUserId) {
          const {
            data: { user },
            error: authErr,
          } = await supabase.auth.getUser()

          if (authErr || !user) {
            router.replace('/login?portal=owner&redirect=/owner/create-listing')
            return
          }

          const profile = await fetchOwnProfile(supabase, user.id)
          if (profile?.role === 'customer') {
            router.replace('/customer')
            return
          }
          if (profile?.role === 'admin') {
            router.replace('/admin')
            return
          }
          resolvedUserId = user.id
        }

        if (!editId) return

        const [{ data: prop, error }, { data: imgs }] = await Promise.all([
          supabase
            .from('properties')
            .select('*')
            .eq('id', editId)
            .eq('owner_id', resolvedUserId)
            .maybeSingle(),
          supabase
            .from('property_images')
            .select('id, image_url, is_primary, display_order')
            .eq('property_id', editId)
            .order('display_order', { ascending: true }),
        ])

        if (error || !prop) {
          setSubmitError('Property listing not found or you do not have permission to edit it.')
          return
        }

        if (prop) {
          setFormData({
            title: prop.title || '',
            category: prop.category || 'residential',
            sub_category: prop.sub_category || 'Apartment',
            listing_type: prop.listing_type || 'rent',
            description: prop.description || '',
            address: prop.address || '',
            locality: prop.locality || '',
            city: prop.city || '',
            state: prop.state || '',
            pincode: prop.pincode || '',
            landmark: prop.landmark || '',
            bedrooms: typeof prop.bedrooms === 'number' && prop.bedrooms > 0 ? String(prop.bedrooms) : '',
            bathrooms: typeof prop.bathrooms === 'number' && prop.bathrooms > 0 ? String(prop.bathrooms) : '',
            area_sqft: prop.area_sqft && prop.area_sqft > 0 ? String(prop.area_sqft) : '',
            carpet_area: prop.carpet_area && prop.carpet_area > 0 ? String(prop.carpet_area) : '',
            floor: prop.floor_number != null ? String(prop.floor_number) : '',
            total_floors: prop.total_floors != null ? String(prop.total_floors) : '',
            balconies: prop.balconies != null ? String(prop.balconies) : '',
            furnishing: prop.furnishing || '',
            parking: prop.parking || '',
            building_age: prop.building_age || '',
            price: prop.price ? String(prop.price) : '',
            security_deposit: prop.security_deposit && Number(prop.security_deposit) > 0 ? String(prop.security_deposit) : '',
            maintenance: prop.monthly_maintenance != null ? String(prop.monthly_maintenance) : '',
            is_negotiable: Boolean(prop.is_negotiable),
            lease_duration: prop.lease_duration || '',
            amenities: Array.isArray(prop.amenities) ? prop.amenities : [],
            imagesUploaded: [],
            documentsUploaded: [],
          })
          setCreatedPropertyId(prop.id)
          setExistingVerificationStage(prop.verification_stage || null)
          setExistingStatus(prop.status || null)

          if (imgs) {
            const loadedPhotos = imgs.filter((m: any) => !isVideoUrl(m.image_url))
            const loadedVideos = imgs.filter((m: any) => isVideoUrl(m.image_url))
            setExistingImages(loadedPhotos)
            setExistingVideos(loadedVideos)
            const primaryPhoto = loadedPhotos.find((m: any) => m.is_primary) || loadedPhotos[0]
            if (primaryPhoto) {
              setCoverSelection({ kind: 'existing', id: primaryPhoto.id })
            }
          }
        }
      } catch (err) {
        console.error('Failed to load listing for edit:', err)
        setSubmitError('Unable to load property editor. Please refresh and try again.')
      } finally {
        setIsLoadingPage(false)
      }
    }
    initAndLoadEdit()
  }, [editId, hasServerOwnerSession, portalSession, router])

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

  const handleSaveOrPublish = async (targetStatus: 'draft' | 'published') => {
    setSubmitError(null)
    setSavedAsDraft(targetStatus === 'draft')

    // Strict client-side validation of required fields without fabricating fake defaults
    const cleanTitle = formData.title.trim()
    const cleanDesc = formData.description.trim()
    const cleanAddress = formData.address.trim()
    const cleanCity = formData.city.trim()
    const cleanState = formData.state.trim()
    const cleanPincode = formData.pincode.trim()
    const numericPrice = parseFloat(formData.price)

    if (cleanTitle.length < 5) {
      setSubmitError('Please enter a property title (at least 5 characters) in Step 1.')
      return
    }
    if (cleanDesc.length < 20) {
      setSubmitError('Please enter a property description (at least 20 characters) in Step 1.')
      return
    }
    if (cleanAddress.length < 5 || cleanCity.length < 2 || cleanState.length < 2 || !/^[0-9]{5,10}$/.test(cleanPincode)) {
      setSubmitError('Please complete Address, City, State, and a 5–10 digit Pincode in Step 2.')
      return
    }
    if (isNaN(numericPrice) || numericPrice <= 0) {
      setSubmitError('Please enter a valid positive asking price/rent in Step 4.')
      return
    }

    setIsSubmitting(true)
    setUploadStatusText(targetStatus === 'draft' ? 'Saving draft to database...' : 'Publishing property listing...')

    try {
      const supabase = createClient()
      let resolvedUserId = hasServerOwnerSession ? portalSession!.userId : null
      if (!resolvedUserId) {
        const { data: { user } } = await supabase.auth.getUser()
        resolvedUserId = user?.id ?? null
      }

      if (!resolvedUserId) {
        setSubmitError('You must be signed in as a property owner to save or publish a listing.')
        setIsSubmitting(false)
        return
      }

      const parseOptionalInt = (val: string): number | null => {
        const trimmed = val.trim()
        if (!trimmed) return null
        const n = parseInt(trimmed, 10)
        return isNaN(n) ? null : n
      }
      const parseOptionalNum = (val: string): number | null => {
        const trimmed = val.trim()
        if (!trimmed) return null
        const n = parseFloat(trimmed)
        return isNaN(n) ? null : n
      }

      const numericArea = parseOptionalInt(formData.area_sqft)
      const normalizedCategory = ['residential', 'commercial', 'land', 'other'].includes(formData.category)
        ? formData.category
        : 'other'

      const apiPayload = {
        ...(editId ? { id: editId } : {}),
        title: cleanTitle,
        description: cleanDesc,
        category: normalizedCategory,
        sub_category: formData.sub_category || 'Apartment',
        listing_type: formData.listing_type || 'rent',
        price: numericPrice,
        security_deposit: parseOptionalNum(formData.security_deposit),
        area_sqft: numericArea && numericArea > 0 ? numericArea : null,
        carpet_area: parseOptionalInt(formData.carpet_area),
        bedrooms: parseOptionalInt(formData.bedrooms),
        bathrooms: parseOptionalInt(formData.bathrooms),
        balconies: parseOptionalInt(formData.balconies),
        floor_number: parseOptionalInt(formData.floor),
        total_floors: parseOptionalInt(formData.total_floors),
        furnishing: formData.furnishing || null,
        parking: formData.parking.trim() || null,
        building_age: formData.building_age.trim() || null,
        landmark: formData.landmark.trim() || null,
        monthly_maintenance: parseOptionalNum(formData.maintenance),
        is_negotiable: Boolean(formData.is_negotiable),
        lease_duration: formData.lease_duration.trim() || null,
        address: cleanAddress,
        locality: formData.locality.trim(),
        city: cleanCity,
        state: cleanState,
        pincode: cleanPincode,
        amenities: formData.amenities,
        verification_stage: documentFiles.length > 0 ? 'evidence_submitted' : 'identity_checked',
        status: targetStatus,
      }

      const saveRes = await fetch('/api/properties', {
        method: editId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(apiPayload),
      })
      const saveJson = await saveRes.json().catch(() => ({}))
      if (!saveRes.ok || !saveJson.property?.id) {
        throw new Error(saveJson.error || 'Failed to save property listing to database.')
      }

      const targetPropId: string = saveJson.property.id
      setCreatedPropertyId(targetPropId)

      // Determine which image is selected as the cover photo
      const effectiveCover =
        coverSelection ||
        (existingImages.length > 0
          ? { kind: 'existing' as const, id: existingImages[0].id }
          : imageFiles.length > 0
          ? { kind: 'new' as const, index: 0 }
          : null)

      // Reset existing cover flag before applying chosen cover if editing existing images
      if (editId && existingImages.length > 0) {
        const chosenExistingId = effectiveCover?.kind === 'existing' ? effectiveCover.id : null
        await Promise.all(
          existingImages.map((img) =>
            supabase
              .from('property_images')
              .update({ is_primary: img.id === chosenExistingId })
              .eq('id', img.id)
          )
        )
      }

      // Upload photos & videos concurrently and verify EVERY upload + DB insert
      if ((imageFiles.length > 0 || videoFiles.length > 0) && targetPropId) {
        setUploadStatusText(
          `Uploading ${imageFiles.length} photo(s) and ${videoFiles.length} video(s) to storage...`
        )
        const baseOrder = existingImages.length

        const photoResults = await Promise.all(
          imageFiles.map(async (item, i) => {
            const uploadRes = await uploadPropertyImage(item.file, resolvedUserId, targetPropId)
            if (uploadRes.error || !uploadRes.url) {
              throw new Error(`Photo upload failed (${item.file.name}): ${uploadRes.error || 'Unknown error'}`)
            }
            const isPrimary = effectiveCover?.kind === 'new' && effectiveCover.index === i
            const { error: rowErr } = await supabase.from('property_images').insert({
              property_id: targetPropId,
              image_url: uploadRes.url,
              is_primary: isPrimary,
              display_order: baseOrder + i,
            })
            if (rowErr) {
              throw new Error(`Failed saving photo metadata (${item.file.name}): ${rowErr.message}`)
            }
            return uploadRes.url
          })
        )

        const videoBaseOrder = baseOrder + photoResults.length
        await Promise.all(
          videoFiles.map(async (item, idx) => {
            const uploadRes = await uploadPropertyVideo(item.file, resolvedUserId, targetPropId)
            if (uploadRes.error || !uploadRes.url) {
              throw new Error(`Video upload failed (${item.file.name}): ${uploadRes.error || 'Unknown error'}`)
            }
            const { error: rowErr } = await supabase.from('property_images').insert({
              property_id: targetPropId,
              image_url: uploadRes.url,
              is_primary: false,
              display_order: videoBaseOrder + idx,
            })
            if (rowErr) {
              throw new Error(`Failed saving video metadata (${item.file.name}): ${rowErr.message}`)
            }
          })
        )
      }

      // Upload private ownership documents and fail visibly on any upload error
      if (documentFiles.length > 0 && targetPropId) {
        setUploadStatusText(`Uploading ${documentFiles.length} deed document(s) to private storage...`)
        await Promise.all(
          documentFiles.map(async (file) => {
            const lowerName = file.name.toLowerCase()
            const docType = lowerName.includes('patta')
              ? 'patta'
              : lowerName.includes('ec')
              ? 'ec'
              : lowerName.includes('tax')
              ? 'tax_receipt'
              : 'sale_deed'

            const uploadRes = await uploadOwnershipDocument(file, resolvedUserId, targetPropId)
            if (uploadRes.error || !uploadRes.path) {
              throw new Error(`Document upload failed (${file.name}): ${uploadRes.error || 'Unknown error'}`)
            }
            const { error: docRowErr } = await supabase.from('property_documents').insert({
              property_id: targetPropId,
              owner_id: resolvedUserId,
              document_type: docType,
              document_url: uploadRes.path,
              verification_status: 'pending',
              notes: `Original file: ${file.name}`,
            })
            if (docRowErr) {
              throw new Error(`Failed recording document (${file.name}): ${docRowErr.message}`)
            }
          })
        )
      }

      // Public discovery (/api/properties) reads live database state cleanly without stale cache

      // Insert verification review & owner notification concurrently
      await Promise.allSettled([
        supabase.from('verification_reviews').insert({
          property_id: targetPropId,
          status: documentFiles.length > 0 ? 'evidence_submitted' : 'identity_checked',
          duplicate_risk_score: saveJson.potentialDuplicatesFound ? 0.85 : 0.0,
          admin_notes:
            saveJson.duplicateWarning ||
            (targetStatus === 'published'
              ? 'Owner published listing.'
              : 'Owner saved listing draft.'),
        }),
        supabase.from('notifications').insert({
          user_id: resolvedUserId,
          title: targetStatus === 'published' ? 'Property Listing Published' : 'Property Draft Saved',
          message:
            targetStatus === 'published'
              ? `Your property listing "${cleanTitle}" is now live in public discovery.`
              : `Your property draft "${cleanTitle}" has been saved in your Owner Dashboard.`,
          link: `/property/${targetPropId}`,
          type: 'info',
        }),
      ])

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

  if (isLoadingPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
          <div className="h-32 rounded-3xl bg-slate-200/70 animate-pulse" />
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
            <span>Loading Listing Editor...</span>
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
                            <option value="land">Land &amp; Plots</option>
                            <option value="other">Other (Industrial / Warehouse)</option>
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
                            label="Locality / Neighborhood (Optional)"
                            placeholder="e.g. Adyar, Whitefield, Indiranagar"
                            value={formData.locality}
                            onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                          />
                        </div>
                        <div>
                          <Input
                            label="City"
                            placeholder="e.g. Chennai"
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
                            placeholder="e.g. Tamil Nadu"
                            value={formData.state}
                            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                            required
                          />
                        </div>
                        <div>
                          <Input
                            label="Pincode"
                            placeholder="e.g. 600020"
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
                          label="Super Built-up Area (Sq.Ft) (Optional)"
                          type="number"
                          min="1"
                          placeholder="Leave blank if not specified"
                          value={formData.area_sqft}
                          onChange={(e) => setFormData({ ...formData, area_sqft: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          label="Carpet Area (Sq.Ft) (Optional)"
                          type="number"
                          min="1"
                          placeholder="Leave blank if not specified"
                          value={formData.carpet_area}
                          onChange={(e) => setFormData({ ...formData, carpet_area: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Furnishing Status (Optional)
                        </label>
                        <select
                          value={formData.furnishing}
                          onChange={(e) => setFormData({ ...formData, furnishing: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="">Not Specified (Optional)</option>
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
                            Bedrooms (Optional)
                          </label>
                          <select
                            value={formData.bedrooms}
                            onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="">Not Specified (Optional)</option>
                            <option value="1">1 BHK</option>
                            <option value="2">2 BHK</option>
                            <option value="3">3 BHK</option>
                            <option value="4">4+ BHK</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                            Bathrooms (Optional)
                          </label>
                          <select
                            value={formData.bathrooms}
                            onChange={(e) => setFormData({ ...formData, bathrooms: e.target.value })}
                            className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                          >
                            <option value="">Not Specified (Optional)</option>
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                            <option value="4">4+</option>
                          </select>
                        </div>
                        <div>
                          <Input
                            label="Floor No. (Optional)"
                            type="number"
                            min="0"
                            placeholder="e.g. 2"
                            value={formData.floor}
                            onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                          />
                        </div>
                        <div>
                          <Input
                            label="Total Floors (Optional)"
                            type="number"
                            min="1"
                            placeholder="e.g. 5"
                            value={formData.total_floors}
                            onChange={(e) => setFormData({ ...formData, total_floors: e.target.value })}
                          />
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                      <div>
                        <Input
                          label="Balconies (Optional)"
                          type="number"
                          min="0"
                          placeholder="Leave blank if none"
                          value={formData.balconies}
                          onChange={(e) => setFormData({ ...formData, balconies: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          label="Parking (Optional)"
                          placeholder="e.g. 1 Covered Car Slot"
                          value={formData.parking}
                          onChange={(e) => setFormData({ ...formData, parking: e.target.value })}
                        />
                      </div>
                      <div>
                        <Input
                          label="Building Age (Optional)"
                          placeholder="e.g. New / 3 Years"
                          value={formData.building_age}
                          onChange={(e) => setFormData({ ...formData, building_age: e.target.value })}
                        />
                      </div>
                    </div>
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
                          label="Monthly Maintenance (₹) (Optional)"
                          type="number"
                          min="0"
                          placeholder="Leave blank if none"
                          value={formData.maintenance}
                          onChange={(e) => setFormData({ ...formData, maintenance: e.target.value })}
                        />
                      </div>
                    </div>

                    {formData.listing_type !== 'sale' && (
                      <div>
                        <Input
                          label="Lease / Rental Tenure (Optional)"
                          placeholder="e.g. 11 Months, 24 Months"
                          value={formData.lease_duration}
                          onChange={(e) => setFormData({ ...formData, lease_duration: e.target.value })}
                        />
                      </div>
                    )}

                    <div className="flex items-center gap-3 bg-slate-50 p-4 rounded-xl border border-gray-200">
                      <input
                        type="checkbox"
                        id="negotiable"
                        checked={formData.is_negotiable}
                        onChange={(e) => setFormData({ ...formData, is_negotiable: e.target.checked })}
                        className="w-4 h-4 text-[#10B981] focus:ring-[#10B981] rounded"
                      />
                      <label htmlFor="negotiable" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        Price is open to reasonable negotiation for customers and buyers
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
                            const areaVal = Number(formData.area_sqft)
                            if (!formData.area_sqft.trim() || Number.isNaN(areaVal) || areaVal <= 0) {
                              setValuationError('Enter a valid Built-up Area (sq.ft) in Step 3 before calculating a price benchmark.')
                              return
                            }
                            setValuationError(null)
                            setIsCalculatingValuation(true)
                            try {
                              const res = await fetch('/api/ml/predict-rent', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  area_sqft: areaVal,
                                  bedrooms: Number(formData.bedrooms) || 0,
                                  bathrooms: Number(formData.bathrooms) || 0,
                                  city: formData.city.trim() || 'Chennai',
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
                              } else {
                                const errData = await res.json().catch(() => ({}))
                                setValuationError(errData.error || 'Unable to calculate benchmark for current inputs.')
                              }
                            } catch (err) {
                              console.error('Valuation error:', err)
                              setValuationError('Network error calculating benchmark.')
                            } finally {
                              setIsCalculatingValuation(false)
                            }
                          }}
                          className="font-bold text-xs"
                        >
                          {isCalculatingValuation ? 'Calculating...' : 'Calculate Fair Price'}
                        </Button>
                      </div>

                      {valuationError && (
                        <div className="p-2.5 bg-amber-500/20 border border-amber-400/40 rounded-xl text-[11px] text-amber-100">
                          {valuationError}
                        </div>
                      )}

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

                {/* STEP 6: Photos & Walkthrough Videos Upload */}
                {currentStep === 6 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <Upload className="w-5 h-5 text-[#10B981]" /> 6. Property Photos, Cover Selection &amp; Videos
                    </h2>

                    <div className="space-y-3">
                      <FileUpload
                        label="Upload Property Photos (Exterior, Living Room, Bedrooms, Kitchen)"
                        accept=".jpg,.jpeg,.png,.webp"
                        multiple={true}
                        maxSizeMB={5}
                        helperText="JPG, PNG, or WEBP up to 5MB each. Select your preferred Cover Photo below."
                        onFilesSelected={(files) => {
                          const wrapped = files.map((file) => ({
                            file,
                            previewUrl: URL.createObjectURL(file),
                          }))
                          setImageFiles((prev) => {
                            const next = [...prev, ...wrapped]
                            if (!coverSelection && existingImages.length === 0 && next.length > 0) {
                              setCoverSelection({ kind: 'new', index: 0 })
                            }
                            return next
                          })
                          const names = files.map((f) => f.name)
                          setFormData((prev) => ({
                            ...prev,
                            imagesUploaded: [...prev.imagesUploaded, ...names],
                          }))
                        }}
                        onFileRemove={(idx) => {
                          setImageFiles((prev) => {
                            const removed = prev[idx]
                            if (removed) URL.revokeObjectURL(removed.previewUrl)
                            const next = prev.filter((_, i) => i !== idx)
                            if (coverSelection?.kind === 'new') {
                              if (coverSelection.index === idx) {
                                if (existingImages.length > 0) {
                                  setCoverSelection({ kind: 'existing', id: existingImages[0].id })
                                } else if (next.length > 0) {
                                  setCoverSelection({ kind: 'new', index: 0 })
                                } else {
                                  setCoverSelection(null)
                                }
                              } else if (coverSelection.index > idx) {
                                setCoverSelection({ kind: 'new', index: coverSelection.index - 1 })
                              }
                            }
                            return next
                          })
                          setFormData((prev) => ({
                            ...prev,
                            imagesUploaded: prev.imagesUploaded.filter((_, i) => i !== idx),
                          }))
                        }}
                      />

                      {(existingImages.length > 0 || imageFiles.length > 0) && (
                        <div className="space-y-2 pt-2">
                          <span className="text-xs font-bold text-[#0F2D4A] block">
                            Photo Gallery &amp; Cover Photo Selection ({existingImages.length + imageFiles.length} total)
                          </span>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {existingImages.map((img) => {
                              const isCover =
                                coverSelection?.kind === 'existing'
                                  ? coverSelection.id === img.id
                                  : !coverSelection && existingImages[0]?.id === img.id
                              return (
                                <div
                                  key={img.id}
                                  className={`relative rounded-xl overflow-hidden border-2 aspect-video bg-slate-100 ${
                                    isCover ? 'border-[#10B981] ring-2 ring-[#10B981]/30' : 'border-gray-200'
                                  }`}
                                >
                                  <img src={img.image_url} alt="Uploaded property photo" className="w-full h-full object-cover" />
                                  {isCover ? (
                                    <span className="absolute top-1.5 left-1.5 bg-[#10B981] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                                      Cover Photo
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setCoverSelection({ kind: 'existing', id: img.id })}
                                      className="absolute top-1.5 left-1.5 bg-[#0F2D4A]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-md hover:bg-[#10B981] cursor-pointer"
                                    >
                                      Set as Cover
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const supabase = createClient()
                                      const { error: delErr } = await supabase
                                        .from('property_images')
                                        .delete()
                                        .eq('id', img.id)
                                      if (delErr) {
                                        setSubmitError(`Failed to delete photo: ${delErr.message}`)
                                        return
                                      }
                                      await deletePropertyMediaObject(img.image_url)
                                      setExistingImages((prev) => {
                                        const next = prev.filter((item) => item.id !== img.id)
                                        if (coverSelection?.kind === 'existing' && coverSelection.id === img.id) {
                                          if (next.length > 0) setCoverSelection({ kind: 'existing', id: next[0].id })
                                          else if (imageFiles.length > 0) setCoverSelection({ kind: 'new', index: 0 })
                                          else setCoverSelection(null)
                                        }
                                        return next
                                      })
                                    }}
                                    className="absolute top-1.5 right-1.5 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs hover:bg-rose-700 cursor-pointer"
                                  >
                                    Remove
                                  </button>
                                </div>
                              )
                            })}

                            {imageFiles.map((item, idx) => {
                              const isCover =
                                coverSelection?.kind === 'new'
                                  ? coverSelection.index === idx
                                  : !coverSelection && existingImages.length === 0 && idx === 0
                              return (
                                <div
                                  key={`new-img-${idx}`}
                                  className={`relative rounded-xl overflow-hidden border-2 aspect-video bg-slate-100 ${
                                    isCover ? 'border-[#10B981] ring-2 ring-[#10B981]/30' : 'border-gray-200'
                                  }`}
                                >
                                  <img src={item.previewUrl} alt={item.file.name} className="w-full h-full object-cover" />
                                  {isCover ? (
                                    <span className="absolute top-1.5 left-1.5 bg-[#10B981] text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md shadow-xs">
                                      Cover Photo
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setCoverSelection({ kind: 'new', index: idx })}
                                      className="absolute top-1.5 left-1.5 bg-[#0F2D4A]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-md hover:bg-[#10B981] cursor-pointer"
                                    >
                                      Set as Cover
                                    </button>
                                  )}
                                  <span className="absolute bottom-1.5 left-1.5 bg-black/60 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded">
                                    Ready
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Walkthrough Videos Section */}
                    <div className="pt-4 border-t border-gray-100 space-y-3">
                      <FileUpload
                        label="Upload Walkthrough Videos (Optional)"
                        accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                        multiple={true}
                        maxSizeMB={25}
                        helperText="MP4, WEBM, or MOV walkthrough clips up to 25MB each."
                        onFilesSelected={(files) => {
                          const wrapped = files.map((file) => ({
                            file,
                            previewUrl: URL.createObjectURL(file),
                          }))
                          setVideoFiles((prev) => [...prev, ...wrapped])
                        }}
                        onFileRemove={(idx) => {
                          setVideoFiles((prev) => {
                            const removed = prev[idx]
                            if (removed) URL.revokeObjectURL(removed.previewUrl)
                            return prev.filter((_, i) => i !== idx)
                          })
                        }}
                      />

                      {(existingVideos.length > 0 || videoFiles.length > 0) && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          {existingVideos.map((vid) => (
                            <div key={vid.id} className="relative rounded-xl overflow-hidden border border-gray-200 bg-slate-900">
                              <video src={vid.image_url} controls preload="metadata" className="w-full h-44 object-cover" />
                              <button
                                type="button"
                                onClick={async () => {
                                  const supabase = createClient()
                                  const { error: delErr } = await supabase
                                    .from('property_images')
                                    .delete()
                                    .eq('id', vid.id)
                                  if (delErr) {
                                    setSubmitError(`Failed to delete video: ${delErr.message}`)
                                    return
                                  }
                                  await deletePropertyMediaObject(vid.image_url)
                                  setExistingVideos((prev) => prev.filter((item) => item.id !== vid.id))
                                }}
                                className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs hover:bg-rose-700 cursor-pointer"
                              >
                                Remove Video
                              </button>
                            </div>
                          ))}
                          {videoFiles.map((item, idx) => (
                            <div key={`new-vid-${idx}`} className="relative rounded-xl overflow-hidden border border-emerald-200 bg-slate-900">
                              <video src={item.previewUrl} controls preload="metadata" className="w-full h-44 object-cover" />
                              <span className="absolute top-2 left-2 bg-[#10B981] text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                                Queued: {item.file.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 7: Ownership Evidence Upload & OCR Document Analysis */}
                {currentStep === 7 && (
                  <div className="space-y-6 animate-in fade-in duration-200">
                    <h2 className="text-lg font-bold text-[#0F2D4A] flex items-center gap-2 border-b border-gray-100 pb-3">
                      <ShieldCheck className="w-5 h-5 text-[#10B981]" /> 7. Document Upload &amp; OCR Text Extraction (Patta / EC / Sale Deed)
                    </h2>

                    <div className="bg-emerald-50/70 border border-emerald-200 p-4 rounded-2xl text-xs space-y-2">
                      <div className="flex items-center gap-2 text-[#0F2D4A] font-bold">
                        <ShieldCheck className="w-4 h-4 text-[#10B981]" /> Document Analysis Assistance
                      </div>
                      <p className="text-gray-600 leading-relaxed">
                        Uploaded Patta certificates, Encumbrance Certificates (EC), and Sale Deeds are stored in private Supabase Storage buckets. You can run OCR text extraction to check for missing fields or potential inconsistencies before submitting.
                      </p>
                      <p className="text-[11px] text-amber-800 font-semibold">
                        Disclaimer: OCR extracts document text and highlights possible inconsistencies for manual review only. It does not certify document authenticity, legal ownership, or legal clearance.
                      </p>
                    </div>

                    <Input
                      label="Survey / Patta Number (Optional for OCR Comparison)"
                      placeholder="e.g. 412/3B"
                      value={surveyNumber}
                      onChange={(e) => setSurveyNumber(e.target.value)}
                    />

                    <FileUpload
                      label="Upload Title Evidence (Patta Certificate, EC, Registered Sale Deed, Property Tax Receipt)"
                      accept=".pdf,.png,.jpeg,.jpg,.webp"
                      multiple={true}
                      maxSizeMB={5}
                      helperText="Max 5 MB per file. Stored in private Supabase Storage buckets under Row-Level Security."
                      onFilesSelected={(files) => {
                        setDocumentFiles((prev) => [...prev, ...files])
                        setOcrAnalysis(null)
                        setOcrError(null)
                        const names = files.map((f) => f.name)
                        setFormData((prev) => ({
                          ...prev,
                          documentsUploaded: [...prev.documentsUploaded, ...names],
                        }))
                      }}
                      onFileRemove={(idx) => {
                        setDocumentFiles((prev) => prev.filter((_, i) => i !== idx))
                        setOcrAnalysis(null)
                        setFormData((prev) => ({
                          ...prev,
                          documentsUploaded: prev.documentsUploaded.filter((_, i) => i !== idx),
                        }))
                      }}
                    />

                    {documentFiles.length > 0 && (
                      <div className="space-y-3 bg-slate-50 p-4 rounded-2xl border border-gray-200">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="text-xs font-bold text-[#0F2D4A]">
                            Run OCR Extraction &amp; Field Comparison ({documentFiles[0].name})
                          </span>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isAnalyzingOcr}
                            onClick={async () => {
                              setIsAnalyzingOcr(true)
                              setOcrError(null)
                              try {
                                const fd = new FormData()
                                fd.append('file', documentFiles[0])
                                fd.append(
                                  'listing_data',
                                  JSON.stringify({
                                    title: formData.title,
                                    address: formData.address,
                                    city: formData.city,
                                    locality: formData.locality,
                                    survey_number: surveyNumber,
                                  })
                                )
                                const res = await fetch('/api/documents/analyze', {
                                  method: 'POST',
                                  body: fd,
                                })
                                const data = await res.json()
                                if (!res.ok && !data.extraction) {
                                  setOcrError(data.error || 'Document OCR analysis failed.')
                                } else {
                                  setOcrAnalysis(data)
                                }
                              } catch (err: unknown) {
                                setOcrError(err instanceof Error ? err.message : 'OCR request failed')
                              } finally {
                                setIsAnalyzingOcr(false)
                              }
                            }}
                            className="font-bold text-xs"
                          >
                            {isAnalyzingOcr ? 'Extracting Text...' : 'Run OCR Check'}
                          </Button>
                        </div>

                        {ocrError && (
                          <p className="text-xs text-rose-700 bg-rose-50 p-2.5 rounded-lg border border-rose-200">
                            {ocrError}
                          </p>
                        )}

                        {ocrAnalysis && (
                          <div className="space-y-3 text-xs bg-white p-4 rounded-xl border border-gray-200">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <span className="font-bold text-[#0F2D4A]">
                                {ocrAnalysis.consistency?.verdict_message || ocrAnalysis.extraction?.message}
                              </span>
                              <Badge
                                variant={
                                  ocrAnalysis.consistency?.status === 'consistent'
                                    ? 'emerald'
                                    : ocrAnalysis.consistency?.status === 'inconsistency_detected'
                                    ? 'danger'
                                    : 'warning'
                                }
                              >
                                {ocrAnalysis.consistency?.status === 'consistent'
                                  ? 'Information Extracted'
                                  : ocrAnalysis.consistency?.status === 'inconsistency_detected'
                                  ? 'Potential Inconsistency'
                                  : 'Manual Review Recommended'}
                              </Badge>
                            </div>

                            {ocrAnalysis.consistency?.checklist?.length > 0 && (
                              <div className="space-y-1.5">
                                {ocrAnalysis.consistency.checklist.map((item: any, idx: number) => (
                                  <div key={idx} className="p-2 rounded-lg bg-slate-50 border border-slate-100 flex justify-between gap-2">
                                    <span className="font-semibold text-[#0F2D4A]">{item.field}</span>
                                    <span className="text-gray-600 text-right">{item.detail}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {ocrAnalysis.extraction?.raw_text_snippet && (
                              <div className="space-y-1">
                                <span className="font-bold text-gray-500 text-[10px] uppercase block">
                                  Extracted Text Snippet (Manual Review)
                                </span>
                                <pre className="p-2.5 bg-slate-900 text-slate-100 rounded-lg text-[11px] whitespace-pre-wrap max-h-32 overflow-y-auto font-mono">
                                  {ocrAnalysis.extraction.raw_text_snippet}
                                </pre>
                              </div>
                            )}

                            <p className="text-[10px] text-gray-500 italic">
                              {ocrAnalysis.legal_disclaimer}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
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
                          <span className="font-extrabold text-[#0F2D4A] text-sm">{formData.title || 'Not specified yet'}</span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Category &amp; Type</span>
                          <span className="font-bold text-gray-700 capitalize">{formData.category} • {formData.sub_category} ({formData.listing_type})</span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Location</span>
                          <span className="font-bold text-gray-700">
                            {[formData.address, formData.locality, formData.city, formData.state, formData.pincode].filter(Boolean).join(', ') || 'Not specified yet'}
                          </span>
                        </div>
                        <div>
                          <span className="text-gray-400 uppercase font-bold block">Financials</span>
                          <span className="font-bold text-gray-700">
                            {formData.price ? `₹ ${Number(formData.price).toLocaleString('en-IN')}` : 'Not specified'}
                            {formData.listing_type === 'rent' && formData.price ? ' /mo' : ''}
                            {formData.security_deposit ? ` • Deposit: ₹ ${Number(formData.security_deposit).toLocaleString('en-IN')}` : ''}
                          </span>
                        </div>
                      </div>

                      {(formData.area_sqft || formData.bedrooms || formData.bathrooms || formData.furnishing) && (
                        <div className="pt-2 border-t border-gray-200 flex flex-wrap gap-3 text-[11px] text-gray-700 font-semibold">
                          {formData.area_sqft && <span>Area: {formData.area_sqft} sq.ft</span>}
                          {formData.bedrooms && <span>Bedrooms: {formData.bedrooms} BHK</span>}
                          {formData.bathrooms && <span>Bathrooms: {formData.bathrooms}</span>}
                          {formData.furnishing && <span className="capitalize">Furnishing: {formData.furnishing}</span>}
                        </div>
                      )}

                      {formData.amenities.length > 0 && (
                        <div className="pt-2 border-t border-gray-200">
                          <span className="text-gray-400 uppercase font-bold block mb-1">Selected Amenities ({formData.amenities.length})</span>
                          <div className="flex flex-wrap gap-1.5">
                            {formData.amenities.map((item) => (
                              <Badge key={item} variant="mint">{item}</Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-gray-500">
                        <div>Photos: <span className="font-bold text-gray-700">{existingImages.length + imageFiles.length} file(s)</span></div>
                        <div>Videos: <span className="font-bold text-gray-700">{existingVideos.length + videoFiles.length} file(s)</span></div>
                        <div>Title deeds: <span className="font-bold text-gray-700">{documentFiles.length} file(s)</span></div>
                      </div>
                    </div>

                    <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
                      <span>
                        Choose <strong>Save as Draft</strong> to keep this listing private in your Owner Dashboard, or <strong>Publish Listing</strong> to make it immediately discoverable to customers (with optional deeds submitted for review).
                      </span>
                    </div>

                    {submitError && (
                      <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <span>{submitError}</span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-4">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handlePrev}
                        disabled={isSubmitting}
                        className="font-bold"
                      >
                        <ArrowLeft className="w-4 h-4 mr-1" /> Previous Step
                      </Button>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <Button
                          type="button"
                          onClick={() => handleSaveOrPublish('draft')}
                          disabled={isSubmitting}
                          variant="outline"
                          size="lg"
                          className="font-bold gap-2"
                        >
                          <span>{isSubmitting && savedAsDraft ? 'Saving Draft...' : 'Save as Draft'}</span>
                        </Button>

                        <Button
                          type="button"
                          onClick={() => handleSaveOrPublish('published')}
                          disabled={isSubmitting}
                          variant="primary"
                          size="lg"
                          className="font-bold gap-2 shadow-md"
                        >
                          {isSubmitting && !savedAsDraft ? (
                            <>
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span>{uploadStatusText || 'Publishing Listing...'}</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-5 h-5" />
                              <span>{editId ? 'Save & Publish Changes' : 'Publish Listing'}</span>
                            </>
                          )}
                        </Button>
                      </div>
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
              <Badge variant={savedAsDraft ? 'neutral' : 'mint'} className="mb-2">
                {savedAsDraft ? 'Saved as Private Draft' : 'Published & Live'}
              </Badge>
              <h2 className="text-2xl font-extrabold text-[#0F2D4A]">
                {savedAsDraft ? 'Listing Draft Saved Successfully' : 'Property Listing Published Successfully'}
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Your property listing <strong>&quot;{formData.title}&quot;</strong> has been saved to PropNexa.{' '}
                {savedAsDraft
                  ? 'Draft listings remain private to you until you choose to publish them.'
                  : 'It is now visible to customers in Explore and Customer Discovery.'}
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
                <span className="text-gray-500">Visibility Status:</span>
                <span className={`font-bold ${savedAsDraft ? 'text-gray-700' : 'text-[#10B981]'}`}>
                  {savedAsDraft ? 'Draft (Owner Only)' : 'Published (Discoverable)'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Verification Stage:</span>
                <span className="font-bold text-amber-600">
                  {documentFiles.length > 0 ? 'Evidence Submitted' : 'Owner Submitted'}
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              {createdPropertyId && (
                <Link
                  href={`/property/${createdPropertyId}`}
                  className={buttonVariants({ variant: 'secondary', className: 'font-bold' })}
                >
                  View Created Listing
                </Link>
              )}
              <Link
                href="/owner"
                className={buttonVariants({ variant: 'primary', className: 'font-bold' })}
              >
                Return to Owner Dashboard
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
