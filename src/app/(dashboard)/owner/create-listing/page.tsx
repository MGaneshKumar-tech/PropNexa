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
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Check,
  Loader2,
  ChevronDown,
  ChevronUp,
  Save,
  Send,
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent } from '@/components/ui/Card'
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

type CategoryKey = 'residential' | 'commercial' | 'land' | 'other'

const SUBCATEGORIES_BY_CATEGORY: Record<CategoryKey, string[]> = {
  residential: ['Apartment', 'Independent House', 'Villa', 'Studio'],
  commercial: ['Commercial Shop', 'Office Space', 'Showroom', 'Warehouse'],
  land: ['Residential Plot', 'Commercial Land', 'Agricultural Land'],
  other: ['Warehouse', 'Farmhouse', 'Guest House'],
}

const AMENITIES_BY_CATEGORY: Record<string, string[]> = {
  land: [
    'DTCP Approved',
    'CMDA Approved',
    'RERA Registered',
    'Main Road Access',
    'Corner Plot',
    'Compound Wall',
    'Gated Layout',
    '3-Phase Power',
    'Borewell / Water Supply',
  ],
  commercial: [
    'Main Road Access',
    'Glass Facade',
    'Customer Parking',
    'Power Backup',
    'Elevator / Lift',
    'Central AC',
    'CCTV Surveillance',
    '3-Phase Power',
    'Security Guard',
  ],
  warehouse: [
    'Dock Levelers',
    'Main Road Access',
    'Heavy Floor Load',
    '3-Phase High Tension',
    'Fire NOC Ready',
    'CCTV Surveillance',
    'Security Guard',
    'Turbo Ventilators',
  ],
  residential: [
    'Covered Car Parking',
    'Power Backup',
    'Elevator / Lift',
    'Security Guard',
    'CCTV Surveillance',
    '24/7 Water Supply',
    'Garden / Lawn',
    'Gated Community',
    'Modular Kitchen',
    'Air Conditioning',
    'Gym / Fitness Room',
    'Swimming Pool',
  ],
}

const TITLE_PLACEHOLDERS: Record<string, string> = {
  land: 'e.g. DTCP Approved 1800 sq.ft Residential Plot in Madurai',
  commercial: 'e.g. Main Road Corner Commercial Shop with 20ft Frontage',
  warehouse: 'e.g. Pre-Engineered Logistics Warehouse with 3 Loading Bays',
  residential: 'e.g. Spacious 3BHK Independent House with Covered Car Parking',
}

function CreateListingFormContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams?.get('edit')
  const portalSession = usePortalSession()
  const hasServerOwnerSession = portalSession?.role === 'owner' && Boolean(portalSession.userId)

  const [isLoadingPage, setIsLoadingPage] = useState(!hasServerOwnerSession || Boolean(editId))
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [uploadStatusText, setUploadStatusText] = useState<string>('')
  const [createdPropertyId, setCreatedPropertyId] = useState<string | null>(null)
  const [savedAsDraft, setSavedAsDraft] = useState(false)

  // Progressive disclosure toggles (keeps form fast & uncluttered)
  const [showExtraSpecs, setShowExtraSpecs] = useState(false)
  const [showMediaExtras, setShowMediaExtras] = useState(false)
  const [showVerificationSection, setShowVerificationSection] = useState(false)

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

  // OCR Analysis State (Optional)
  const [surveyNumber, setSurveyNumber] = useState('')
  const [ocrAnalysis, setOcrAnalysis] = useState<any | null>(null)
  const [isAnalyzingOcr, setIsAnalyzingOcr] = useState(false)
  const [ocrError, setOcrError] = useState<string | null>(null)

  // AI Valuation State (Optional)
  const [aiValuation, setAiValuation] = useState<{
    point: number
    min: number
    max: number
    confidence: number
    factors: string[]
  } | null>(null)
  const [valuationError, setValuationError] = useState<string | null>(null)
  const [isCalculatingValuation, setIsCalculatingValuation] = useState(false)

  // Form State (optional attributes remain blank & save as NULL unless explicitly entered)
  const [formData, setFormData] = useState({
    title: '',
    category: 'residential' as CategoryKey,
    sub_category: 'Apartment',
    listing_type: 'sale' as 'sale' | 'rent' | 'lease',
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
  })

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

        const cat = (['residential', 'commercial', 'land', 'other'].includes(prop.category)
          ? prop.category
          : 'residential') as CategoryKey

        setFormData({
          title: prop.title || '',
          category: cat,
          sub_category: prop.sub_category || SUBCATEGORIES_BY_CATEGORY[cat][0],
          listing_type: (prop.listing_type || 'sale') as 'sale' | 'rent' | 'lease',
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
        })
        setCreatedPropertyId(prop.id)

        if (imgs) {
          const loadedPhotos = imgs.filter((m: any) => !isVideoUrl(m.image_url))
          const loadedVideos = imgs.filter((m: any) => isVideoUrl(m.image_url))
          setExistingImages(loadedPhotos)
          setExistingVideos(loadedVideos)
          if (loadedVideos.length > 0) setShowMediaExtras(true)
          const primaryPhoto = loadedPhotos.find((m: any) => m.is_primary) || loadedPhotos[0]
          if (primaryPhoto) {
            setCoverSelection({ kind: 'existing', id: primaryPhoto.id })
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

  const subLow = formData.sub_category.toLowerCase()
  const isLandType = formData.category === 'land' || subLow.includes('plot') || subLow.includes('land')
  const isWarehouseType = subLow.includes('warehouse')
  const isShopType = subLow.includes('shop') || subLow.includes('showroom')
  const isOfficeType = subLow.includes('office')
  const isApartmentType = subLow.includes('apartment') || subLow.includes('studio')
  const isHouseOrVilla =
    !isLandType && !isWarehouseType && !isShopType && !isOfficeType && !isApartmentType

  const amenityPool = isLandType
    ? AMENITIES_BY_CATEGORY.land
    : isWarehouseType
    ? AMENITIES_BY_CATEGORY.warehouse
    : formData.category === 'commercial'
    ? AMENITIES_BY_CATEGORY.commercial
    : AMENITIES_BY_CATEGORY.residential

  const handleCategoryChange = (nextCategory: CategoryKey) => {
    const nextDefaultSub = SUBCATEGORIES_BY_CATEGORY[nextCategory][0]
    setFormData((prev) => ({
      ...prev,
      category: nextCategory,
      sub_category: nextDefaultSub,
      // Clear hidden residential specs when switching into land or commercial categories
      ...(nextCategory === 'land'
        ? { bedrooms: '', bathrooms: '', floor: '', total_floors: '', balconies: '', furnishing: '', parking: '', carpet_area: '', building_age: '', amenities: [] }
        : nextCategory === 'commercial'
        ? { bedrooms: '', balconies: '', amenities: [] }
        : { amenities: [] }),
    }))
  }

  const handleSubCategoryChange = (nextSub: string) => {
    const nextLow = nextSub.toLowerCase()
    setFormData((prev) => ({
      ...prev,
      sub_category: nextSub,
      ...(nextLow.includes('warehouse') ? { bedrooms: '', balconies: '', furnishing: '' } : {}),
    }))
  }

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

  const handleSaveOrPublish = async (targetStatus: 'draft' | 'published') => {
    setSubmitError(null)
    setSavedAsDraft(targetStatus === 'draft')

    const cleanTitle = formData.title.trim()
    const cleanDesc = formData.description.trim()
    const cleanAddress = formData.address.trim()
    const cleanCity = formData.city.trim()
    const cleanState = formData.state.trim()
    const cleanPincode = formData.pincode.trim()
    const numericPrice = parseFloat(formData.price)

    if (cleanTitle.length < 5) {
      setSubmitError('Please enter a Property Title (at least 5 characters).')
      return
    }
    if (isNaN(numericPrice) || numericPrice <= 0) {
      setSubmitError('Please enter a valid positive asking Price / Rent.')
      return
    }
    if (cleanAddress.length < 5 || cleanCity.length < 2 || cleanState.length < 2 || !/^[0-9]{5,10}$/.test(cleanPincode)) {
      setSubmitError('Please enter Street Address, City, State, and a 5–10 digit Pincode.')
      return
    }
    if (cleanDesc.length < 20) {
      setSubmitError('Please write a short Property Description (at least 20 characters).')
      return
    }
    if (targetStatus === 'published' && existingImages.length + imageFiles.length === 0) {
      setSubmitError('Please upload at least 1 property photograph before publishing (or click "Save as Draft" to add photos later).')
      return
    }

    setIsSubmitting(true)
    setUploadStatusText(targetStatus === 'draft' ? 'Saving draft...' : 'Publishing listing...')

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
      const apiPayload = {
        ...(editId ? { id: editId } : {}),
        title: cleanTitle,
        description: cleanDesc,
        category: formData.category,
        sub_category: formData.sub_category,
        listing_type: formData.listing_type,
        price: numericPrice,
        security_deposit: formData.listing_type === 'sale' ? null : parseOptionalNum(formData.security_deposit),
        area_sqft: numericArea && numericArea > 0 ? numericArea : null,
        carpet_area: isLandType ? null : parseOptionalInt(formData.carpet_area),
        bedrooms: isLandType || formData.category === 'commercial' || isWarehouseType ? null : parseOptionalInt(formData.bedrooms),
        bathrooms: isLandType ? null : parseOptionalInt(formData.bathrooms),
        balconies: isLandType || formData.category === 'commercial' || isWarehouseType ? null : parseOptionalInt(formData.balconies),
        floor_number: isLandType || isWarehouseType ? null : parseOptionalInt(formData.floor),
        total_floors: isLandType || isWarehouseType ? null : parseOptionalInt(formData.total_floors),
        furnishing: isLandType || isWarehouseType ? null : formData.furnishing || null,
        parking: formData.parking.trim() || null,
        building_age: isLandType ? null : formData.building_age.trim() || null,
        landmark: formData.landmark.trim() || null,
        monthly_maintenance: parseOptionalNum(formData.maintenance),
        is_negotiable: Boolean(formData.is_negotiable),
        lease_duration: formData.listing_type === 'sale' ? null : formData.lease_duration.trim() || null,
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

      const effectiveCover =
        coverSelection ||
        (existingImages.length > 0
          ? { kind: 'existing' as const, id: existingImages[0].id }
          : imageFiles.length > 0
          ? { kind: 'new' as const, index: 0 }
          : null)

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

      if ((imageFiles.length > 0 || videoFiles.length > 0) && targetPropId) {
        setUploadStatusText(
          `Uploading ${imageFiles.length} photo(s)${videoFiles.length > 0 ? ` and ${videoFiles.length} video(s)` : ''}...`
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

      if (documentFiles.length > 0 && targetPropId) {
        setUploadStatusText(`Uploading ${documentFiles.length} private deed document(s)...`)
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

  if (isLoadingPage) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
          <div className="h-28 rounded-3xl bg-slate-200/70 animate-pulse" />
          <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#10B981]" />
            <span>Loading Listing Publisher...</span>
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

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        {/* Top Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/owner" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#10B981] transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Owner Dashboard
          </Link>
          <Badge variant="mint" className="gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> Quick &amp; Conditional Publisher
          </Badge>
        </div>

        {!submitted ? (
          <div className="space-y-6">
            {/* Compact Header Banner */}
            <div className="bg-[#0F2D4A] text-white p-6 rounded-3xl space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                {editId ? 'Edit Property Listing' : 'Publish a Property'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300">
                Complete only the essential details below and add a photo to publish immediately. Category-specific optional details adapt automatically.
              </p>
            </div>

            {/* SECTION 1: ESSENTIAL INFORMATION */}
            <Card className="shadow-xs border-gray-200">
              <CardContent className="p-5 sm:p-7 space-y-5">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F2D4A] flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-[#10B981]" /> 1. Essential Property Details
                  </h2>
                  <span className="text-[11px] font-bold text-[#10B981] bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    Required
                  </span>
                </div>

                <Input
                  label="Property Title"
                  placeholder={TITLE_PLACEHOLDERS[formData.category] || TITLE_PLACEHOLDERS.residential}
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Category <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => handleCategoryChange(e.target.value as CategoryKey)}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    >
                      <option value="residential">Residential</option>
                      <option value="commercial">Commercial</option>
                      <option value="land">Land &amp; Plots</option>
                      <option value="other">Other (Warehouse / Farm)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Property Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.sub_category}
                      onChange={(e) => handleSubCategoryChange(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    >
                      {SUBCATEGORIES_BY_CATEGORY[formData.category].map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                      Deal Type <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={formData.listing_type}
                      onChange={(e) => setFormData({ ...formData, listing_type: e.target.value as 'sale' | 'rent' | 'lease' })}
                      className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    >
                      <option value="sale">For Sale</option>
                      <option value="rent">For Rent</option>
                      <option value="lease">Long-term Lease</option>
                    </select>
                  </div>
                </div>

                {/* Price + Optional Negotiable / Deposit */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <Input
                    label={
                      formData.listing_type === 'rent'
                        ? 'Monthly Rent (₹) *'
                        : formData.listing_type === 'lease'
                        ? 'Annual / Lease Amount (₹) *'
                        : 'Expected Sale Price (₹) *'
                    }
                    type="number"
                    min="1"
                    placeholder={formData.listing_type === 'sale' ? 'e.g. 4500000' : 'e.g. 22000'}
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    required
                  />
                  {formData.listing_type !== 'sale' ? (
                    <Input
                      label="Security Deposit (₹) (Optional)"
                      type="number"
                      min="0"
                      placeholder="e.g. 100000"
                      value={formData.security_deposit}
                      onChange={(e) => setFormData({ ...formData, security_deposit: e.target.value })}
                    />
                  ) : (
                    <div className="pt-6 flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        id="negotiable-inline"
                        checked={formData.is_negotiable}
                        onChange={(e) => setFormData({ ...formData, is_negotiable: e.target.checked })}
                        className="w-4 h-4 text-[#10B981] focus:ring-[#10B981] rounded"
                      />
                      <label htmlFor="negotiable-inline" className="text-xs font-semibold text-gray-700 cursor-pointer">
                        Price is open to negotiation (Optional)
                      </label>
                    </div>
                  )}
                </div>

                {/* Location */}
                <div className="pt-2 border-t border-gray-100 space-y-4">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2D4A]">
                    <MapPin className="w-4 h-4 text-[#10B981]" /> Property Location
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Street / Plot Address *"
                      placeholder={isLandType ? 'e.g. Plot 14, NH Bypass Extension' : 'e.g. Door No 45, 2nd Main Road'}
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      required
                    />
                    <Input
                      label="Locality / Area (Optional)"
                      placeholder="e.g. Anna Nagar, Adyar, Saravanampatti"
                      value={formData.locality}
                      onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="City *"
                      placeholder="e.g. Chennai"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      required
                    />
                    <Input
                      label="State *"
                      placeholder="e.g. Tamil Nadu"
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      required
                    />
                    <Input
                      label="Pincode *"
                      placeholder="e.g. 600020"
                      value={formData.pincode}
                      onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                      required
                    />
                  </div>
                </div>

                {/* Short Description */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Short Property Description <span className="text-rose-500">*</span>
                    </label>
                    <span className={`text-[11px] font-semibold ${formData.description.trim().length >= 20 ? 'text-[#10B981]' : 'text-gray-400'}`}>
                      {formData.description.trim().length} / 20+ chars
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder={
                      isLandType
                        ? 'Describe road width, boundary fencing, facing, and nearby transit or schools...'
                        : 'Briefly highlight ventilation, nearby transit, facing, or key features...'
                    }
                    className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
              </CardContent>
            </Card>

            {/* SECTION 2: PROPERTY PHOTOGRAPHS (REQUIRED TO PUBLISH, OPTIONAL VIDEO) */}
            <Card className="shadow-xs border-gray-200">
              <CardContent className="p-5 sm:p-7 space-y-5">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F2D4A] flex items-center gap-2">
                    <Upload className="w-5 h-5 text-[#10B981]" /> 2. Property Photographs
                  </h2>
                  <span className="text-[11px] font-bold text-[#10B981] bg-emerald-50 px-2.5 py-0.5 rounded-full">
                    Min 1 Photo to Publish
                  </span>
                </div>

                <FileUpload
                  label="Upload Property Photos"
                  accept=".jpg,.jpeg,.png,.webp"
                  multiple={true}
                  maxSizeMB={5}
                  helperText="JPG, PNG, or WEBP up to 5MB each. First photo is auto-set as cover (change anytime below)."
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
                  }}
                />

                {(existingImages.length > 0 || imageFiles.length > 0) && (
                  <div className="space-y-2 pt-1">
                    <span className="text-xs font-bold text-[#0F2D4A] block">
                      Uploaded Photos ({existingImages.length + imageFiles.length})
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
                                Cover
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setCoverSelection({ kind: 'existing', id: img.id })}
                                className="absolute top-1.5 left-1.5 bg-[#0F2D4A]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-md hover:bg-[#10B981] cursor-pointer"
                              >
                                Set Cover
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
                                Cover
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setCoverSelection({ kind: 'new', index: idx })}
                                className="absolute top-1.5 left-1.5 bg-[#0F2D4A]/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-md hover:bg-[#10B981] cursor-pointer"
                              >
                                Set Cover
                              </button>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Collapsible Walkthrough Videos */}
                <div className="pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowMediaExtras((prev) => !prev)}
                    className="flex items-center justify-between w-full text-xs font-bold text-[#0F2D4A] hover:text-[#10B981] cursor-pointer"
                  >
                    <span>+ Add Walkthrough Videos (Optional)</span>
                    {showMediaExtras ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showMediaExtras && (
                    <div className="mt-4 space-y-3">
                      <FileUpload
                        label="Walkthrough Videos (Optional)"
                        accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                        multiple={true}
                        maxSizeMB={25}
                        helperText="MP4, WEBM, or MOV clips up to 25MB each."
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
                              <video src={vid.image_url} controls preload="metadata" className="w-full h-40 object-cover" />
                              <button
                                type="button"
                                onClick={async () => {
                                  const supabase = createClient()
                                  const { error: delErr } = await supabase.from('property_images').delete().eq('id', vid.id)
                                  if (delErr) {
                                    setSubmitError(`Failed to delete video: ${delErr.message}`)
                                    return
                                  }
                                  await deletePropertyMediaObject(vid.image_url)
                                  setExistingVideos((prev) => prev.filter((item) => item.id !== vid.id))
                                }}
                                className="absolute top-2 right-2 bg-rose-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md cursor-pointer"
                              >
                                Remove Video
                              </button>
                            </div>
                          ))}
                          {videoFiles.map((item, idx) => (
                            <div key={`new-vid-${idx}`} className="relative rounded-xl overflow-hidden border border-emerald-200 bg-slate-900">
                              <video src={item.previewUrl} controls preload="metadata" className="w-full h-40 object-cover" />
                              <span className="absolute top-2 left-2 bg-[#10B981] text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                                Queued: {item.file.name}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* SECTION 3: CONDITIONAL CATEGORY-SPECIFIC OPTIONAL SPECIFICATIONS */}
            <Card className="shadow-xs border-gray-200">
              <CardContent className="p-5 sm:p-7 space-y-5">
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0F2D4A] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#10B981]" /> 3. {formData.sub_category} Specifications (Optional)
                  </h2>
                  <span className="text-[11px] font-semibold text-gray-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    Leave blank if N/A
                  </span>
                </div>

                {/* Category-Specific Primary Specs Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Input
                    label={
                      isLandType
                        ? 'Land Area (Sq.Ft) (Optional)'
                        : isShopType
                        ? 'Shop Area (Sq.Ft) (Optional)'
                        : isOfficeType
                        ? 'Office Area (Sq.Ft) (Optional)'
                        : isWarehouseType
                        ? 'Storage Area (Sq.Ft) (Optional)'
                        : 'Built-up Area (Sq.Ft) (Optional)'
                    }
                    type="number"
                    min="1"
                    placeholder="e.g. 1500"
                    value={formData.area_sqft}
                    onChange={(e) => setFormData({ ...formData, area_sqft: e.target.value })}
                  />

                  {(isHouseOrVilla || isApartmentType) && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Bedrooms (Optional)
                        </label>
                        <select
                          value={formData.bedrooms}
                          onChange={(e) => setFormData({ ...formData, bedrooms: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="">Not Specified</option>
                          <option value="1">1 BHK</option>
                          <option value="2">2 BHK</option>
                          <option value="3">3 BHK</option>
                          <option value="4">4 BHK</option>
                          <option value="5">5+ BHK</option>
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
                          <option value="">Not Specified</option>
                          <option value="1">1</option>
                          <option value="2">2</option>
                          <option value="3">3</option>
                          <option value="4">4+</option>
                        </select>
                      </div>
                    </>
                  )}

                  {isLandType && (
                    <Input
                      label="Road Access / Nearby Landmark (Optional)"
                      placeholder="e.g. 40ft Blacktop Road, Near Bypass"
                      value={formData.landmark}
                      onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                    />
                  )}

                  {(isApartmentType || isShopType || isOfficeType) && (
                    <Input
                      label={isShopType ? 'Floor / Level (Optional)' : 'Floor No. (Optional)'}
                      type="number"
                      min="0"
                      placeholder="e.g. 0 for Ground, 2"
                      value={formData.floor}
                      onChange={(e) => setFormData({ ...formData, floor: e.target.value })}
                    />
                  )}

                  {(isApartmentType || isOfficeType) && (
                    <Input
                      label="Total Floors (Optional)"
                      type="number"
                      min="1"
                      placeholder="e.g. 5"
                      value={formData.total_floors}
                      onChange={(e) => setFormData({ ...formData, total_floors: e.target.value })}
                    />
                  )}

                  {!isLandType && !isWarehouseType && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Furnishing (Optional)
                      </label>
                      <select
                        value={formData.furnishing}
                        onChange={(e) => setFormData({ ...formData, furnishing: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      >
                        <option value="">Not Specified</option>
                        <option value="unfurnished">Unfurnished</option>
                        <option value="semi-furnished">Semi-Furnished</option>
                        <option value="fully-furnished">Fully Furnished</option>
                      </select>
                    </div>
                  )}

                  {!isLandType && (
                    <Input
                      label={isWarehouseType ? 'Truck / Loading Bays (Optional)' : 'Parking (Optional)'}
                      placeholder={isWarehouseType ? 'e.g. 3 Container Bays' : 'e.g. 1 Covered Car Slot'}
                      value={formData.parking}
                      onChange={(e) => setFormData({ ...formData, parking: e.target.value })}
                    />
                  )}
                </div>

                {/* Contextual Amenities Chips */}
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Key Highlights &amp; Amenities (Optional)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {amenityPool.map((item) => {
                      const isSelected = formData.amenities.includes(item)
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleAmenity(item)}
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-50 border-[#10B981] text-[#0F2D4A]'
                              : 'bg-white border-gray-200 text-gray-600 hover:bg-slate-50'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#10B981]" />}
                          <span>{item}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Optional Extended Fields Toggle */}
                <div className="pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowExtraSpecs((prev) => !prev)}
                    className="flex items-center justify-between w-full text-xs font-bold text-[#0F2D4A] hover:text-[#10B981] cursor-pointer"
                  >
                    <span>+ Additional Optional Details (Maintenance, Benchmark Valuation, Landmarks)</span>
                    {showExtraSpecs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showExtraSpecs && (
                    <div className="mt-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {!isLandType && (
                          <Input
                            label="Nearby Landmark (Optional)"
                            placeholder="e.g. Near Metro / Hospital"
                            value={formData.landmark}
                            onChange={(e) => setFormData({ ...formData, landmark: e.target.value })}
                          />
                        )}
                        <Input
                          label="Monthly Maintenance (₹) (Optional)"
                          type="number"
                          min="0"
                          placeholder="Leave blank if none"
                          value={formData.maintenance}
                          onChange={(e) => setFormData({ ...formData, maintenance: e.target.value })}
                        />
                        {formData.listing_type !== 'sale' && (
                          <Input
                            label="Lease / Rental Tenure (Optional)"
                            placeholder="e.g. 11 Months"
                            value={formData.lease_duration}
                            onChange={(e) => setFormData({ ...formData, lease_duration: e.target.value })}
                          />
                        )}
                      </div>

                      {/* Optional Fair Price Benchmark */}
                      <div className="bg-slate-900 text-white p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold">
                            <IndianRupee className="w-4 h-4 text-[#10B981]" /> Fair Price Benchmark Helper (Optional)
                          </div>
                          <p className="text-[11px] text-slate-300">
                            {aiValuation
                              ? `Suggested Range: ₹ ${aiValuation.min.toLocaleString('en-IN')} – ₹ ${aiValuation.max.toLocaleString('en-IN')}`
                              : 'Estimate a city & area price reference based on entered Sq.Ft.'}
                          </p>
                          {valuationError && <p className="text-[11px] text-amber-300">{valuationError}</p>}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {aiValuation && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setFormData({ ...formData, price: String(aiValuation.point) })}
                              className="bg-white text-[#0F2D4A] text-xs font-bold"
                            >
                              Use ₹ {aiValuation.point.toLocaleString('en-IN')}
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={isCalculatingValuation}
                            onClick={async () => {
                              const areaVal = Number(formData.area_sqft)
                              if (!formData.area_sqft.trim() || Number.isNaN(areaVal) || areaVal <= 0) {
                                setValuationError('Enter a valid Area (Sq.Ft) above before estimating a price band.')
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
                                  setValuationError(errData.error || 'Unable to estimate benchmark.')
                                }
                              } catch {
                                setValuationError('Network error calculating benchmark.')
                              } finally {
                                setIsCalculatingValuation(false)
                              }
                            }}
                            className="text-xs font-bold"
                          >
                            {isCalculatingValuation ? 'Estimating...' : 'Estimate Fair Price'}
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional Ownership Evidence & OCR Toggle */}
                <div className="pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setShowVerificationSection((prev) => !prev)}
                    className="flex items-center justify-between w-full text-xs font-bold text-[#0F2D4A] hover:text-[#10B981] cursor-pointer"
                  >
                    <span>+ Upload Private Ownership Documents / Run OCR Check (Optional)</span>
                    {showVerificationSection ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>

                  {showVerificationSection && (
                    <div className="mt-4 space-y-4">
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3 font-medium">
                        Uploaded Patta / EC / Sale Deeds are stored privately under Row-Level Security. OCR extracts text to assist manual review only and does not certify legal ownership.
                      </p>

                      <Input
                        label="Survey / Patta Number (Optional)"
                        placeholder="e.g. 412/3B"
                        value={surveyNumber}
                        onChange={(e) => setSurveyNumber(e.target.value)}
                      />

                      <FileUpload
                        label="Upload Title Evidence (Optional)"
                        accept=".pdf,.png,.jpeg,.jpg,.webp"
                        multiple={true}
                        maxSizeMB={5}
                        helperText="PDF, PNG, or JPG up to 5MB each."
                        onFilesSelected={(files) => {
                          setDocumentFiles((prev) => [...prev, ...files])
                          setOcrAnalysis(null)
                          setOcrError(null)
                        }}
                        onFileRemove={(idx) => {
                          setDocumentFiles((prev) => prev.filter((_, i) => i !== idx))
                          setOcrAnalysis(null)
                        }}
                      />

                      {documentFiles.length > 0 && (
                        <div className="space-y-2 bg-slate-50 p-3.5 rounded-xl border border-gray-200">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-bold text-[#0F2D4A]">
                              Extract Text &amp; Check Consistency ({documentFiles[0].name})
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
                                  const res = await fetch('/api/documents/analyze', { method: 'POST', body: fd })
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
                              className="text-xs font-bold"
                            >
                              {isAnalyzingOcr ? 'Extracting...' : 'Run OCR Check'}
                            </Button>
                          </div>

                          {ocrError && <p className="text-xs text-rose-700">{ocrError}</p>}

                          {ocrAnalysis && (
                            <div className="bg-white p-3 rounded-lg border border-gray-200 text-xs space-y-2">
                              <div className="font-bold text-[#0F2D4A]">
                                {ocrAnalysis.consistency?.verdict_message || ocrAnalysis.extraction?.message}
                              </div>
                              <p className="text-[10px] text-gray-500 italic">{ocrAnalysis.legal_disclaimer}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* ERROR BANNER */}
            {submitError && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start gap-2 font-medium">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* CLEAN SAVE / PUBLISH ACTION BAR */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-xs">
              <div className="text-xs text-gray-500">
                Save privately as a draft anytime, or publish directly to Customer Discovery.
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                <Button
                  type="button"
                  onClick={() => handleSaveOrPublish('draft')}
                  disabled={isSubmitting}
                  variant="outline"
                  size="lg"
                  className="font-bold gap-2"
                >
                  <Save className="w-4 h-4" />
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
                      <span>{uploadStatusText || 'Publishing...'}</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>{editId ? 'Save & Update Listing' : 'Publish Listing'}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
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
                Your listing <strong>&quot;{formData.title}&quot;</strong> has been saved to PropNexa.{' '}
                {savedAsDraft
                  ? 'Draft listings remain private to you until you publish them.'
                  : 'It is now visible to customers in Explore and Customer Discovery.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              {createdPropertyId && (
                <Link
                  href={`/property/${createdPropertyId}`}
                  className={buttonVariants({ variant: 'secondary', className: 'font-bold w-full sm:w-auto' })}
                >
                  View Created Listing
                </Link>
              )}
              <Link
                href="/owner?tab=listings"
                className={buttonVariants({ variant: 'primary', className: 'font-bold w-full sm:w-auto' })}
              >
                Return to My Listings
              </Link>
              <Button
                variant="outline"
                onClick={() => setSubmitted(false)}
                className="font-bold w-full sm:w-auto"
              >
                Edit / Create Another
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
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB] text-xs text-gray-500 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
          <span>Loading Publisher...</span>
        </div>
      }
    >
      <CreateListingFormContent />
    </Suspense>
  )
}
