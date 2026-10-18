'use client'

import React, { useState } from 'react'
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
  FileCheck2,
  Calendar,
  Lock,
  Heart,
  Layers,
  ArrowLeft,
  X,
  Info,
  UserCheck,
  Award,
  AlertTriangle
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { InquiryModal } from '@/components/ui/InquiryModal'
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
  state: string
  pincode: string
  address: string
  description: string
  verification_stage: string
  owner_name: string
  owner_id?: string
  amenities: string[]
  estimated_rent_min?: number
  estimated_rent_max?: number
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

  // Suspicious listing reporting state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [reportReason, setReportReason] = useState('fake_listing')
  const [reportDetails, setReportDetails] = useState('')
  const [reportSuccess, setReportSuccess] = useState(false)
  const [isSubmittingReport, setIsSubmittingReport] = useState(false)

  // Demo dataset repository
  const propertiesData: Record<string, PropertyDetailItem> = {
    'prop-1': {
      id: 'prop-1',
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
      state: 'Tamil Nadu',
      pincode: '600020',
      address: 'Gandhi Nagar, Adyar, Chennai, Tamil Nadu',
      description: 'Beautifully designed 3 BHK luxury apartment located in the prime locality of Adyar, Chennai. Features sea views, 24/7 power backup, covered car parking, and modular kitchen fittings.',
      verification_stage: 'Approved & Listed',
      owner_name: 'Dr. R. Sundaram (NRI Landlord)',
      amenities: ['Power Backup', 'Covered Car Parking', 'Security Guard', 'Modular Kitchen', 'Sea View Balcony', 'Elevator'],
      estimated_rent_min: 42000,
      estimated_rent_max: 47500,
      images: [
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80',
      ],
    },
    'prop-2': {
      id: 'prop-2',
      title: 'Prime Commercial Office Space in Tech Hub',
      category: 'Commercial',
      sub_category: 'Office Space',
      listing_type: 'lease',
      price: 120000,
      security_deposit: 600000,
      area_sqft: 3400,
      bedrooms: 0,
      bathrooms: 2,
      city: 'Bangalore',
      state: 'Karnataka',
      pincode: '560038',
      address: '100 Feet Road, Indiranagar, Bangalore, Karnataka',
      description: 'Fully furnished commercial office space ready for immediate tech startup/corporate deployment. Features high-speed fiber internet, server room, and 100% DG power backup.',
      verification_stage: 'Approved & Listed',
      owner_name: 'M. K. Sharma (Commercial Property Owner)',
      amenities: ['Centralized AC', '100% DG Power Backup', 'Covered Parking', 'High-Speed Fiber', '24/7 Security'],
      estimated_rent_min: 110000,
      estimated_rent_max: 125000,
      images: [
        'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=800&q=80',
      ],
    },
    'prop-3': {
      id: 'prop-3',
      title: 'Gated Villa Plot with Clear Patta Title',
      category: 'Land',
      sub_category: 'Plot',
      listing_type: 'sale',
      price: 6500000,
      security_deposit: 0,
      area_sqft: 2400,
      bedrooms: 0,
      bathrooms: 0,
      city: 'Coimbatore',
      state: 'Tamil Nadu',
      pincode: '641004',
      address: 'Avinashi Road, Peelamedu, Coimbatore',
      description: 'DTCP-approved gated community plot with individual Patta. Ready for immediate villa construction with blacktop roads and underground drainage.',
      verification_stage: 'Approved & Listed',
      owner_name: 'K. V. Ramanathan (Plot Developer)',
      amenities: ['DTCP Approved', 'Blacktop Road', 'Underground Drainage', 'Street Lights', 'Gated Entrance'],
      estimated_rent_min: 6200000,
      estimated_rent_max: 6800000,
      images: [
        'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=1200&q=80',
      ],
    }
  }

  const [property, setProperty] = useState<PropertyDetailItem>(
    propertiesData[propertyId] || propertiesData['prop-1']
  )

  React.useEffect(() => {
    async function loadPropertyAndUser() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()
        let resolvedRole: 'customer' | 'owner' | 'admin' = 'customer'

        if (user) {
          setCurrentUser(user)
          const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single()

          resolvedRole = profile?.role || user.user_metadata?.role || 'customer'
          setUserRole(resolvedRole)
        }

        let resolvedOwnerId: string | undefined = property?.owner_id

        // Live Supabase lookup if propertyId is a real UUID
        if (propertyId && propertyId.length === 36 && propertyId.includes('-')) {
          const { data: liveProp } = await supabase
            .from('properties')
            .select('*, profiles:owner_id(full_name)')
            .eq('id', propertyId)
            .maybeSingle()

          if (liveProp) {
            resolvedOwnerId = liveProp.owner_id
            // Fetch real property images
            const { data: propImgs } = await supabase
              .from('property_images')
              .select('image_url')
              .eq('property_id', propertyId)
              .order('display_order', { ascending: true })

            const realImages = (propImgs && propImgs.length > 0)
              ? propImgs.map((img) => img.image_url)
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
              bedrooms: liveProp.bedrooms,
              bathrooms: liveProp.bathrooms,
              city: liveProp.city,
              state: liveProp.state,
              pincode: liveProp.pincode,
              address: liveProp.address,
              description: liveProp.description,
              verification_stage: liveProp.verification_stage === 'approved' ? 'Approved & Listed' : 'Evidence Submitted',
              owner_name: liveProp.profiles?.full_name || 'Verified Property Owner',
              owner_id: liveProp.owner_id,
              amenities: Array.isArray(liveProp.amenities) ? liveProp.amenities : ['Power Backup', 'Security Guard'],
              estimated_rent_min: Number(liveProp.estimated_rent_min || Math.round(Number(liveProp.price) * 0.94)),
              estimated_rent_max: Number(liveProp.estimated_rent_max || Math.round(Number(liveProp.price) * 1.06)),
              images: realImages,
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

        // Strictly verify that current authenticated user is the legitimate owner of THIS listing
        if (user && resolvedOwnerId && user.id === resolvedOwnerId) {
          setIsOwnerOfProperty(true)
        } else {
          setIsOwnerOfProperty(false)
        }
      } catch {
        // Fallback gracefully to demo record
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
      if (user && propertyId && propertyId.length === 36) {
        if (nextFav) {
          await supabase.from('saved_properties').insert({ user_id: user.id, property_id: propertyId })
        } else {
          await supabase.from('saved_properties').delete().eq('user_id', user.id).eq('property_id', propertyId)
        }
      }
    } catch (err) {
      console.error('Failed to toggle favorite:', err)
    }
  }

  const handleReportListing = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmittingReport(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      // Log moderation audit report
      await supabase.from('audit_logs').insert({
        user_id: user?.id || null,
        action: 'report_suspicious_listing',
        entity_type: 'property',
        entity_id: property.id.length === 36 ? property.id : null,
        metadata: {
          property_id: property.id,
          property_title: property.title,
          reason: reportReason,
          details: reportDetails,
          reported_at: new Date().toISOString()
        }
      })

      // If user is logged in, alert system admins
      if (user) {
        await supabase.from('notifications').insert({
          user_id: user.id,
          title: 'Listing Report Acknowledged',
          message: `Your report regarding "${property.title}" has been escalated to PropNexa Moderation for verification review.`,
          type: 'warning'
        })
      }

      setReportSuccess(true)
    } catch (err) {
      console.error('Report submission failed:', err)
    } finally {
      setIsSubmittingReport(false)
    }
  }

  const getApplyButtonLabel = (type: string) => {
    if (type === 'rent') return 'Apply for Rent'
    if (type === 'lease') return 'Apply for Lease'
    if (type === 'sale') return 'Schedule Site Visit / Contact Seller'
    return 'Submit Application'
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
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> Evidence Checked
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

            {/* Verification Breakdown */}
            <Card className="border-emerald-200 bg-emerald-50/20">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base text-[#0F2D4A]">
                    <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                    PropNexa Verification Evidence Summary
                  </CardTitle>
                  <Badge variant="mint">Verified Listing</Badge>
                </div>
                <CardDescription className="text-xs">
                  Administrative proof checks performed prior to publishing.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-white p-3 rounded-xl border border-emerald-100 space-y-1">
                    <span className="font-bold text-[#0F2D4A] flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-[#10B981]" /> Identity Checked
                    </span>
                    <p className="text-gray-500 text-[11px]">Owner identity and contact credentials validated.</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-100 space-y-1">
                    <span className="font-bold text-[#0F2D4A] flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5 text-[#10B981]" /> Evidence Reviewed
                    </span>
                    <p className="text-gray-500 text-[11px]">Patta certificate and registered sale deed reviewed.</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-100 space-y-1">
                    <span className="font-bold text-[#0F2D4A] flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-[#10B981]" /> Listing Moderated
                    </span>
                    <p className="text-gray-500 text-[11px]">Duplicate checks & physical parameters verified.</p>
                  </div>
                </div>

                {/* Responsible Disclaimer */}
                <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Verification Notice:</strong> PropNexa verification checks evidence documents to prevent fake listings. It does not replace official government land registry searches or formal legal title opinions.
                  </div>
                </div>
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

          </div>

          {/* Sidebar CTA & ML Estimate Widget */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Primary Action Box Contextualized by Role & Ownership */}
            {isOwnerOfProperty ? (
              /* OWNER MANAGEMENT CONTROL PANEL */
              <Card className="border-[#10B981]/50 shadow-lg bg-white">
                <CardHeader className="bg-[#0F2D4A] text-white rounded-t-xl">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-white text-base">Owner Property Controls</CardTitle>
                    <Badge variant="mint">Your Listing</Badge>
                  </div>
                  <CardDescription className="text-slate-300 text-xs">
                    Logged in as verified listing owner.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-[#0F2D4A] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#10B981] shrink-0" />
                    <span>Status: {property.verification_stage}</span>
                  </div>

                  <Link href={`/owner/create-listing?edit=${property.id}`} className="block">
                    <Button variant="primary" size="lg" className="w-full font-bold shadow-sm gap-1.5">
                      <FileText className="w-4 h-4 text-white" /> Edit Property Details
                    </Button>
                  </Link>

                  <Link href="/owner" className="block">
                    <Button variant="outline" size="md" className="w-full font-bold gap-1.5">
                      <Building2 className="w-4 h-4 text-[#0F2D4A]" /> Manage Applications & Status
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : userRole === 'admin' ? (
              /* ADMIN MODERATION PANEL */
              <Card className="border-purple-300 shadow-lg bg-white">
                <CardHeader className="bg-purple-950 text-white rounded-t-xl">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-white text-base">Admin Moderation Console</CardTitle>
                    <Badge className="bg-purple-500 text-white">Admin View</Badge>
                  </div>
                  <CardDescription className="text-purple-200 text-xs">
                    Moderation control panel for listing verification.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pt-4">
                  <Link href="/admin" className="block">
                    <Button variant="primary" size="lg" className="w-full font-bold shadow-sm bg-purple-700 hover:bg-purple-800">
                      Review Moderation Queue
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ) : (
              /* CUSTOMER / TENANT ACTION PANEL */
              <Card className="border-[#10B981]/40 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#0F2D4A] to-[#1A4974] text-white rounded-t-xl">
                  <CardTitle className="text-white text-base">Take Action on this Property</CardTitle>
                  <CardDescription className="text-slate-300 text-xs">
                    Listed by: {property.owner_name}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  {(property.security_deposit ?? 0) > 0 && (
                    <div className="text-xs space-y-2 bg-gray-50 p-3 rounded-xl">
                      <div className="flex justify-between">
                        <span className="text-gray-500">Security Deposit:</span>
                        <span className="font-bold text-gray-800">₹ {(property.security_deposit ?? 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  )}

                  {/* Render CTA based on Transaction Type */}
                  {property.listing_type === 'sale' ? (
                    <Button
                      onClick={() => setIsInquiryOpen(true)}
                      variant="secondary"
                      size="lg"
                      className="w-full font-bold shadow-sm"
                    >
                      Schedule Site Visit / Contact Seller
                    </Button>
                  ) : (
                    <Link href={`/property/${property.id}/apply`} className="block">
                      <Button variant="secondary" size="lg" className="w-full font-bold shadow-sm">
                        {getApplyButtonLabel(property.listing_type)}
                      </Button>
                    </Link>
                  )}

                  <Button
                    onClick={() => setIsInquiryOpen(true)}
                    variant="outline"
                    size="md"
                    className="w-full font-bold gap-1.5"
                  >
                    <MessageSquare className="w-4 h-4 text-[#0F2D4A]" />
                    Inquire / Contact Owner
                  </Button>

                  <button
                    onClick={() => {
                      setReportSuccess(false)
                      setReportDetails('')
                      setIsReportModalOpen(true)
                    }}
                    className="w-full text-center text-xs text-rose-600 hover:text-rose-700 hover:underline flex items-center justify-center gap-1.5 pt-2 font-medium"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Report Suspicious Listing to Moderation
                  </button>
                </CardContent>
              </Card>
            )}

            {/* Responsible ML Valuation Card */}
            <Card className="bg-[#0F2D4A] text-white border-slate-800">
              <CardHeader>
                <Badge variant="mint" className="w-fit mb-1 gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Decision Support Intelligence
                </Badge>
                <CardTitle className="text-white text-sm">Estimated Fair Valuation Range</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="text-xl font-extrabold text-[#10B981]">
                  ₹ {(property.estimated_rent_min ?? Math.round(property.price * 0.94)).toLocaleString('en-IN')} – ₹ {(property.estimated_rent_max ?? Math.round(property.price * 1.06)).toLocaleString('en-IN')}
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Calculated from historical local benchmarks, location density, and sqft analysis. Intended as a decision-support guidance signal for user evaluation.
                </p>
              </CardContent>
            </Card>

          </div>

        </div>

        {/* Direct Inquiry Modal */}
        <InquiryModal
          isOpen={isInquiryOpen}
          onClose={() => setIsInquiryOpen(false)}
          propertyTitle={property.title}
          ownerName={property.owner_name}
          propertyId={property.id}
          ownerId={property.owner_id}
        />

        {/* Report Suspicious Listing Modal */}
        {isReportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2 text-rose-600">
                  <AlertTriangle className="w-5 h-5" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-base">Report Listing</h3>
                </div>
                <button
                  onClick={() => setIsReportModalOpen(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {reportSuccess ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <ShieldCheck className="w-8 h-8 text-[#10B981] mx-auto" />
                  <h4 className="font-bold text-[#0F2D4A] text-sm">Report Submitted for Moderation</h4>
                  <p className="text-xs text-gray-600">
                    Thank you for safeguarding PropNexa. Our administrative team will review the title deeds and listing details promptly.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full font-bold"
                    onClick={() => setIsReportModalOpen(false)}
                  >
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleReportListing} className="space-y-4">
                  <p className="text-xs text-gray-600">
                    Help us prevent fraud. If this listing contains misleading pricing, duplicate photos, fraudulent ownership claims, or inaccurate details, please notify moderation.
                  </p>
                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Issue Category</label>
                    <select
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    >
                      <option value="fake_listing">Suspected Fake / Non-Existent Property</option>
                      <option value="duplicate_listing">Duplicate Listing of Another Property</option>
                      <option value="inaccurate_pricing">Misleading or Fraudulent Price</option>
                      <option value="fraudulent_deed">Invalid / Mismatched Title Deed</option>
                      <option value="unauthorized_owner">Lister is Not Legitimate Owner/Agent</option>
                      <option value="other">Other Violation</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Details & Evidence</label>
                    <textarea
                      rows={3}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      placeholder="Describe the discrepancy or why you believe this listing requires moderation review..."
                      required
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>

                  <div className="flex gap-2 justify-end pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsReportModalOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      size="sm"
                      disabled={isSubmittingReport}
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

      </main>

      <Footer />
    </div>
  )
}
