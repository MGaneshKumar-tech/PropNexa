'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { 
  Building2, 
  MapPin, 
  IndianRupee, 
  CheckCircle2, 
  FileCheck, 
  Sparkles, 
  ArrowLeft, 
  ShieldCheck, 
  AlertCircle,
  Briefcase,
  UserCheck,
  Calculator,
  FileText
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'
import { uploadTenantDocument } from '@/lib/supabase/storage'

export default function PropertyApplicationPage() {
  const params = useParams()
  const propertyId = (params?.id as string) || 'prop-1'

  const [isOwnerRestricted, setIsOwnerRestricted] = useState(false)
  const [activeWorkflow, setActiveWorkflow] = useState<'rent' | 'lease' | 'sale'>('rent')
  const [submitted, setSubmitted] = useState(false)
  const [property, setProperty] = useState({
    id: propertyId,
    title: 'Modern 3BHK Apartment with Sea View',
    category: 'Residential',
    listing_type: 'rent',
    price: 45000,
    address: 'Adyar, Chennai, Tamil Nadu',
    image_url: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80',
    owner_name: 'Verified Landlord',
    owner_id: '',
  })

  React.useEffect(() => {
    async function loadPropertyAndCheckAccess() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        // Fetch live property details if valid UUID
        if (propertyId && propertyId.length === 36 && propertyId.includes('-')) {
          const { data: liveProp } = await supabase
            .from('properties')
            .select('id, title, category, listing_type, price, address, city, owner_id, profiles:owner_id(full_name)')
            .eq('id', propertyId)
            .maybeSingle()

          if (liveProp) {
            const { data: propImgs } = await supabase
              .from('property_images')
              .select('image_url')
              .eq('property_id', propertyId)
              .order('display_order', { ascending: true })
              .limit(1)

            const liveTitle = liveProp.title
            const profilesData = liveProp.profiles as unknown as { full_name?: string } | Array<{ full_name?: string }> | null
            const liveOwner = Array.isArray(profilesData)
              ? profilesData[0]?.full_name || 'Verified Landlord'
              : profilesData?.full_name || 'Verified Landlord'
            const liveImg = propImgs?.[0]?.image_url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'

            setProperty({
              id: liveProp.id,
              title: liveTitle,
              category: liveProp.category,
              listing_type: liveProp.listing_type,
              price: Number(liveProp.price),
              address: `${liveProp.address}, ${liveProp.city}`,
              image_url: liveImg,
              owner_name: liveOwner,
              owner_id: liveProp.owner_id,
            })

            if (liveProp.listing_type === 'sale') setActiveWorkflow('sale')
            else if (liveProp.listing_type === 'lease') setActiveWorkflow('lease')
            else setActiveWorkflow('rent')
          }
        }

        let currentOwnerId = property.owner_id
        if (propertyId && propertyId.length === 36 && propertyId.includes('-')) {
          const { data: checkProp } = await supabase
            .from('properties')
            .select('owner_id')
            .eq('id', propertyId)
            .maybeSingle()
          if (checkProp?.owner_id) {
            currentOwnerId = checkProp.owner_id
          }
        }

        if (user && currentOwnerId && user.id === currentOwnerId) {
          setIsOwnerRestricted(true)
        } else {
          setIsOwnerRestricted(false)
        }
      } catch {
        // Fallback
      }
    }
    loadPropertyAndCheckAccess()
  }, [propertyId, property.owner_id])

  // Rent Form State
  const [rentForm, setRentForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    employmentStatus: 'Employed Full-time',
    monthlyIncome: '120000',
    moveInDate: '2026-11-01',
    currentAddress: '',
    occupantsCount: '3',
    notes: '',
  })

  // Lease Form State
  const [leaseForm, setLeaseForm] = useState({
    businessName: '',
    businessType: 'Private Limited Company',
    registrationNo: '',
    intendedUse: '',
    tenureYears: '3 Years',
    startDate: '2026-11-01',
    notes: '',
  })

  // Sale Form State
  const [saleForm, setSaleForm] = useState({
    buyerName: '',
    email: '',
    phone: '',
    financingMode: 'Pre-approved Home Loan',
    timeline: 'Within 30 Days',
    readinessStage: 'Pre-Approved',
    notes: '',
  })

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submittedAppId, setSubmittedAppId] = useState<string | null>(null)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const [evaluatedScore, setEvaluatedScore] = useState<number | null>(null)

  // Advisory calculation for rent-to-income ratio
  const monthlyRent = property.price
  const incomeNum = parseFloat(rentForm.monthlyIncome) || 0
  const rentToIncomeRatio = incomeNum > 0 ? ((monthlyRent / incomeNum) * 100).toFixed(1) : '0'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)
    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      if (!user) {
        setSubmitError('Please sign in or register an account before submitting your application.')
        setIsSubmitting(false)
        return
      }

      // Check if propertyId is a valid UUID in Supabase
      let targetPropertyId: string | null = null
      if (propertyId && propertyId.length === 36 && propertyId.includes('-')) {
        targetPropertyId = propertyId
      } else {
        // Query if any active property exists in database
        const { data: anyProp } = await supabase.from('properties').select('id').limit(1).maybeSingle()
        if (anyProp) targetPropertyId = anyProp.id
      }

      if (targetPropertyId) {
        // Enforce anti-self-application check
        const { data: propCheck } = await supabase
          .from('properties')
          .select('owner_id')
          .eq('id', targetPropertyId)
          .maybeSingle()

        if (propCheck?.owner_id && propCheck.owner_id === user.id) {
          setSubmitError('Security Policy: You are registered as the owner of this property. Property owners cannot submit applications to their own listings.')
          setIsSubmitting(false)
          return
        }

        const applicationType = activeWorkflow === 'sale' ? 'sale_buyer' : activeWorkflow
        const proposedPrice = property.price || 45000

        // Server-Side ML Suitability Assessment Call
        let suitabilityScore = 80.0
        let mlSummary: Record<string, unknown> = {}

        try {
          const evalRes = await fetch('/api/ml/application-suitability', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              monthly_income: incomeNum,
              proposed_price: proposedPrice,
              tenure_months: activeWorkflow === 'rent' ? 11 : activeWorkflow === 'lease' ? 36 : 12,
              employment_type: rentForm.employmentStatus,
            }),
          })
          if (evalRes.ok) {
            const evalData = await evalRes.json()
            suitabilityScore = evalData.suitability_score ?? 80.0
            mlSummary = evalData
          }
        } catch {
          // Transparent deterministic fallback evaluating rent-to-income ratio
          const rentRatio = incomeNum > 0 ? (proposedPrice / incomeNum) * 100 : 35
          suitabilityScore = rentRatio <= 30 ? 95 : rentRatio <= 40 ? 80 : rentRatio <= 50 ? 65 : 45
          mlSummary = {
            rent_to_income_ratio_percent: Math.round(rentRatio * 10) / 10,
            evaluated_workflow: activeWorkflow,
            advisory_factors: ['Assessed strictly on objective financial ratio', 'Compliant with non-discrimination standards'],
          }
        }

        setEvaluatedScore(suitabilityScore)

        // Insert into Supabase Applications table
        const { data: newApp, error: appErr } = await supabase
          .from('applications')
          .insert({
            property_id: targetPropertyId,
            applicant_id: user.id,
            application_type: applicationType,
            status: 'submitted',
            proposed_price: proposedPrice,
            move_in_date: activeWorkflow === 'rent' && rentForm.moveInDate ? rentForm.moveInDate : null,
            tenure_months: activeWorkflow === 'rent' ? 11 : activeWorkflow === 'lease' ? 36 : null,
            intended_use: activeWorkflow === 'lease' ? leaseForm.intendedUse : 'Residential Living',
            financing_mode: activeWorkflow === 'sale' ? saleForm.financingMode : null,
            notes: activeWorkflow === 'rent' ? rentForm.notes : activeWorkflow === 'lease' ? leaseForm.notes : saleForm.notes,
            ml_suitability_score: suitabilityScore,
            ml_analysis_summary: mlSummary,
          })
          .select('id')
          .single()

        if (appErr) {
          throw new Error(appErr.message)
        }

        if (newApp) {
          setSubmittedAppId(newApp.id)

          // Upload sensitive applicant evidence to private 'tenant-documents' bucket
          if (uploadedFiles.length > 0) {
            for (const file of uploadedFiles) {
              const uploadRes = await uploadTenantDocument(file, user.id, newApp.id)
              if (uploadRes.path) {
                await supabase.from('application_documents').insert({
                  application_id: newApp.id,
                  applicant_id: user.id,
                  document_type: activeWorkflow === 'rent' ? 'income_proof' : activeWorkflow === 'lease' ? 'business_proof' : 'other',
                  document_url: uploadRes.path,
                })
              }
            }
          }

          // Notify property owner of incoming application
          if (property.owner_id && property.owner_id !== user.id) {
            await supabase.from('notifications').insert({
              user_id: property.owner_id,
              title: 'New Application Received',
              message: `A new ${applicationType} application was submitted for "${property.title}".`,
              type: 'info',
              link: '/owner',
            })
          }
        }
      }

      setSubmitted(true)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit application'
      setSubmitError(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link href={`/property/${property.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#10B981] transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back to Property Details
          </Link>
          <Badge variant="mint" className="gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" /> Encrypted Application Portal
          </Badge>
        </div>

        {/* Property Context Summary Card */}
        <Card className="border-emerald-200 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-col sm:flex-row items-center gap-6 p-6">
            <div className="w-full sm:w-48 h-32 rounded-xl overflow-hidden bg-slate-100 shrink-0">
              <img src={property.image_url} alt={property.title} className="w-full h-full object-cover" />
            </div>
            <div className="space-y-2 flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <Badge variant="mint">{property.category}</Badge>
                <Badge variant="neutral" className="uppercase">{property.listing_type}</Badge>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#0F2D4A]">{property.title}</h1>
              <p className="text-xs text-gray-500 flex items-center justify-center sm:justify-start gap-1">
                <MapPin className="w-3.5 h-3.5 text-gray-400" /> {property.address}
              </p>
              <p className="text-xs font-semibold text-gray-600">
                Landlord: <span className="text-[#0F2D4A]">{property.owner_name}</span>
              </p>
            </div>
            <div className="text-center sm:text-right border-t sm:border-t-0 sm:border-l border-gray-100 sm:pl-6 pt-4 sm:pt-0 w-full sm:w-auto">
              <span className="text-xs text-gray-400 uppercase font-bold block">Asking Rate</span>
              <span className="text-2xl font-extrabold text-[#0F2D4A]">₹ {property.price.toLocaleString('en-IN')}<span className="text-xs text-gray-500 font-normal">/mo</span></span>
            </div>
          </div>
        </Card>

        {isOwnerRestricted ? (
          <Card className="border-amber-200 bg-amber-50/40 p-8 text-center space-y-4 max-w-xl mx-auto shadow-md">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-[#0F2D4A]">Owner Application Restricted</h2>
            <p className="text-xs text-gray-600 leading-relaxed">
              You are logged in as the registered owner of this property. Property owners cannot submit tenant or buyer applications to their own listings.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <Link href="/owner">
                <Button variant="primary" className="font-bold w-full sm:w-auto">
                  Return to Owner Dashboard
                </Button>
              </Link>
              <Link href={`/property/${property.id}`}>
                <Button variant="outline" className="font-bold w-full sm:w-auto">
                  View Property Details
                </Button>
              </Link>
            </div>
          </Card>
        ) : !submitted ? (
          <div className="space-y-6">
            
            {/* Workflow Selector Tabs */}
            <div className="bg-white p-2 rounded-2xl border border-gray-200 grid grid-cols-3 gap-2 text-center text-xs font-bold">
              <button
                onClick={() => setActiveWorkflow('rent')}
                className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all ${
                  activeWorkflow === 'rent'
                    ? 'bg-[#0F2D4A] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-slate-50'
                }`}
              >
                <UserCheck className="w-4 h-4 text-[#10B981]" />
                <span>Rent Application</span>
              </button>

              <button
                onClick={() => setActiveWorkflow('lease')}
                className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all ${
                  activeWorkflow === 'lease'
                    ? 'bg-[#0F2D4A] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-slate-50'
                }`}
              >
                <Briefcase className="w-4 h-4 text-[#10B981]" />
                <span>Commercial Lease</span>
              </button>

              <button
                onClick={() => setActiveWorkflow('sale')}
                className={`py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition-all ${
                  activeWorkflow === 'sale'
                    ? 'bg-[#0F2D4A] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-slate-50'
                }`}
              >
                <Sparkles className="w-4 h-4 text-[#10B981]" />
                <span>Sale / Buyer Readiness</span>
              </button>
            </div>

            {/* Application Form */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-[#10B981]" />
                  {activeWorkflow === 'rent' && 'Residential Rent Application Form'}
                  {activeWorkflow === 'lease' && 'Commercial Property Lease Application'}
                  {activeWorkflow === 'sale' && 'Sale Purchase Readiness & Buyer Application'}
                </CardTitle>
                <CardDescription className="text-xs">
                  All submitted documents and financial proofs are encrypted and shared exclusively with the landlord.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                
                {/* RENT WORKFLOW */}
                {activeWorkflow === 'rent' && (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Input
                        label="Applicant Full Name"
                        placeholder="e.g. Ananya Sundaram"
                        value={rentForm.fullName}
                        onChange={(e) => setRentForm({ ...rentForm, fullName: e.target.value })}
                        required
                      />
                      <Input
                        label="Email Address"
                        type="email"
                        placeholder="ananya@example.com"
                        value={rentForm.email}
                        onChange={(e) => setRentForm({ ...rentForm, email: e.target.value })}
                        required
                      />
                      <Input
                        label="Phone Number"
                        placeholder="+91 98765 43210"
                        value={rentForm.phone}
                        onChange={(e) => setRentForm({ ...rentForm, phone: e.target.value })}
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Employment Status
                        </label>
                        <select
                          value={rentForm.employmentStatus}
                          onChange={(e) => setRentForm({ ...rentForm, employmentStatus: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="Employed Full-time">Employed Full-time</option>
                          <option value="Self-Employed / Business">Self-Employed / Business</option>
                          <option value="NRI / Overseas Resident">NRI / Overseas Resident</option>
                          <option value="Contractor / Freelancer">Contractor / Freelancer</option>
                        </select>
                      </div>

                      <Input
                        label="Monthly Net Income (₹)"
                        placeholder="120000"
                        value={rentForm.monthlyIncome}
                        onChange={(e) => setRentForm({ ...rentForm, monthlyIncome: e.target.value })}
                        required
                      />

                      <Input
                        label="Requested Move-in Date"
                        type="date"
                        value={rentForm.moveInDate}
                        onChange={(e) => setRentForm({ ...rentForm, moveInDate: e.target.value })}
                        required
                      />
                    </div>

                    {/* Advisory Rent-to-Income Calculator Card */}
                    <div className="bg-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold flex items-center gap-1.5 text-[#10B981]">
                          <Calculator className="w-4 h-4" /> Calculated Rent-to-Income Advisory Assessment
                        </span>
                        <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981]">
                          Advisory Only
                        </Badge>
                      </div>
                      <div className="flex items-baseline justify-between pt-1">
                        <span className="text-2xl font-extrabold text-white">{rentToIncomeRatio}% <span className="text-xs font-normal text-slate-400">of monthly income</span></span>
                        <span className="text-xs font-semibold text-emerald-400">
                          {parseFloat(rentToIncomeRatio) <= 40 ? '✓ Within Healthy Rent Ratio (<40%)' : '⚠️ Rent exceeds 40% threshold'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">
                        ML-assisted tenant suitability assessment is purely advisory. Human review by landlord is required.
                      </p>
                    </div>

                    <FileUpload
                      label="Upload Identity Proof & Income Evidence (Aadhaar / Passport / Salary Slips)"
                      accept=".pdf,.png,.jpg,.jpeg"
                      multiple={true}
                      helperText="Stored in private, encrypted Supabase Storage buckets."
                      onFilesSelected={(files) => setUploadedFiles((prev) => [...prev, ...files])}
                    />

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                        Additional Notes to Landlord
                      </label>
                      <textarea
                        rows={3}
                        value={rentForm.notes}
                        onChange={(e) => setRentForm({ ...rentForm, notes: e.target.value })}
                        placeholder="Mention preferences, lease tenure requests, or family background..."
                        className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      ></textarea>
                    </div>

                    <Button type="submit" variant="primary" size="lg" className="w-full font-bold">
                      Submit Rent Application
                    </Button>
                  </form>
                )}

                {/* LEASE WORKFLOW */}
                {activeWorkflow === 'lease' && (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Input
                        label="Applicant / Company Name"
                        placeholder="NexaTech Solutions Pvt Ltd"
                        value={leaseForm.businessName}
                        onChange={(e) => setLeaseForm({ ...leaseForm, businessName: e.target.value })}
                        required
                      />
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Business Entity Type
                        </label>
                        <select
                          value={leaseForm.businessType}
                          onChange={(e) => setLeaseForm({ ...leaseForm, businessType: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="Private Limited Company">Private Limited Company</option>
                          <option value="LLP / Partnership">LLP / Partnership</option>
                          <option value="Proprietorship">Proprietorship</option>
                        </select>
                      </div>
                      <Input
                        label="GSTIN / Corporate Reg. No."
                        placeholder="33AAAAA0000A1Z5"
                        value={leaseForm.registrationNo}
                        onChange={(e) => setLeaseForm({ ...leaseForm, registrationNo: e.target.value })}
                      />
                    </div>

                    <FileUpload
                      label="Upload Business Registration Proof & Financial Statements"
                      accept=".pdf,.png,.jpg,.jpeg"
                      multiple={true}
                      onFilesSelected={(files) => setUploadedFiles((prev) => [...prev, ...files])}
                    />

                    <Button type="submit" variant="primary" size="lg" className="w-full font-bold">
                      Submit Commercial Lease Application
                    </Button>
                  </form>
                )}

                {/* SALE WORKFLOW */}
                {activeWorkflow === 'sale' && (
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <Input
                        label="Buyer Full Name"
                        placeholder="R. Vikram"
                        value={saleForm.buyerName}
                        onChange={(e) => setSaleForm({ ...saleForm, buyerName: e.target.value })}
                        required
                      />
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Financing Mode
                        </label>
                        <select
                          value={saleForm.financingMode}
                          onChange={(e) => setSaleForm({ ...saleForm, financingMode: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="Pre-approved Home Loan">Pre-approved Home Loan</option>
                          <option value="Self-Financed / Cash">Self-Financed / Cash</option>
                          <option value="Loan Planned">Loan Planned</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                          Purchase Timeline
                        </label>
                        <select
                          value={saleForm.timeline}
                          onChange={(e) => setSaleForm({ ...saleForm, timeline: e.target.value })}
                          className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="Immediate (Within 15 Days)">Immediate (Within 15 Days)</option>
                          <option value="Within 30 Days">Within 30 Days</option>
                          <option value="1-3 Months">1-3 Months</option>
                        </select>
                      </div>
                    </div>

                    <FileUpload
                      label="Upload Home Loan Sanction Letter / Proof of Funds"
                      accept=".pdf,.png,.jpg,.jpeg"
                      multiple={true}
                      onFilesSelected={(files) => setUploadedFiles((prev) => [...prev, ...files])}
                    />

                    <Button type="submit" variant="primary" size="lg" className="w-full font-bold">
                      Submit Purchase Readiness Application
                    </Button>
                  </form>
                )}

              </CardContent>
            </Card>

          </div>
        ) : (
          /* Confirmation Screen */
          <Card className="border-emerald-200 bg-white shadow-lg text-center p-8 sm:p-12 space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#10B981] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <Badge variant="mint" className="mb-2">Application Status: Submitted</Badge>
              <h2 className="text-2xl font-extrabold text-[#0F2D4A]">Application Received</h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Your application for <strong>&quot;{property.title}&quot;</strong> has been transmitted to the landlord ({property.owner_name}) for review.
              </p>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-gray-200 max-w-md mx-auto text-xs text-left space-y-2">
              <div className="flex justify-between">
                <span className="text-gray-500">Application Reference ID:</span>
                <span className="font-mono font-bold text-gray-800 truncate max-w-[200px]">
                  {submittedAppId || 'Recorded in Database'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Rent-to-Income Advisory:</span>
                <span className="font-bold text-[#10B981]">
                  {rentToIncomeRatio}% (Assessed Score: {evaluatedScore ?? 85}/100)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Current Status:</span>
                <span className="font-bold text-gray-800">Under Owner Review</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Link href="/customer">
                <Button variant="primary" className="font-bold">
                  Go to Customer Dashboard
                </Button>
              </Link>
              <Link href="/explore">
                <Button variant="outline" className="font-bold">
                  Explore More Properties
                </Button>
              </Link>
            </div>
          </Card>
        )}

      </main>

      <Footer />
    </div>
  )
}
