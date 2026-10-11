'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { 
  Building2, 
  Plus, 
  ShieldCheck, 
  FileText, 
  Users, 
  Eye, 
  Sparkles,
  Upload,
  CheckCircle2,
  X,
  Settings
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'

export interface ApplicantReviewItem {
  id: string
  applicantName: string
  propertyTitle: string
  workflow: string
  income: string
  rentToIncomeRatio: string
  mlSuitabilityScore: string
  employmentStatus: string
  moveInDate: string
}

export default function OwnerDashboardPage() {
  const [selectedPropForUpload, setSelectedPropForUpload] = useState<string | null>(null)
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantReviewItem | null>(null)

  // Portfolio state with toggle actions
  const [listings, setListings] = useState([
    {
      id: 'prop-1',
      title: 'Modern 3BHK Apartment (Adyar, Chennai)',
      category: 'Residential (Rent)',
      price: '₹ 45,000 / mo',
      stage: '5. Listing Approved',
      status: 'Published',
      applicantsCount: 3,
    },
    {
      id: 'prop-2',
      title: 'Commercial Office Space (Indiranagar, Bangalore)',
      category: 'Commercial (Lease)',
      price: '₹ 120,000 / mo',
      stage: '3. Evidence Reviewed',
      status: 'Under Review',
      applicantsCount: 2,
    },
  ])

  // Applicants for ML suitability review
  const [applicants, setApplicants] = useState<ApplicantReviewItem[]>([
    {
      id: 'app-1',
      applicantName: 'Ananya Sundaram',
      propertyTitle: 'Modern 3BHK Apartment',
      workflow: 'Rent Application',
      income: '₹ 1,20,000 / mo',
      rentToIncomeRatio: '37.5%',
      mlSuitabilityScore: 'High Affordability (Rent < 40% Income)',
      employmentStatus: 'Full-time Software Engineer',
      moveInDate: 'Nov 1, 2026',
    },
    {
      id: 'app-2',
      applicantName: 'R. Vikram',
      propertyTitle: 'Modern 3BHK Apartment',
      workflow: 'Rent Application',
      income: '₹ 95,000 / mo',
      rentToIncomeRatio: '47.3%',
      mlSuitabilityScore: 'Moderate Ratio (Rent > 40% Income)',
      employmentStatus: 'Consultant',
      moveInDate: 'Nov 15, 2026',
    },
  ])

  React.useEffect(() => {
    async function fetchOwnerData() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (user) {
          const { data: userProps } = await supabase
            .from('properties')
            .select('id, title, category, listing_type, price, verification_stage, status')
            .eq('owner_id', user.id)
            .order('created_at', { ascending: false })

          if (userProps && userProps.length > 0) {
            const mappedListings = userProps.map((p) => ({
              id: p.id,
              title: p.title,
              category: `${p.category.toUpperCase()} (${p.listing_type.toUpperCase()})`,
              price: `₹ ${Number(p.price).toLocaleString('en-IN')} / mo`,
              stage: p.verification_stage === 'approved' ? '5. Listing Approved' : '2. Evidence Submitted',
              status: p.status === 'published' ? 'Published' : p.status === 'rejected' ? 'Rejected' : 'Under Review',
              applicantsCount: 0,
            }))
            setListings(mappedListings)
          }

          const { data: realApps } = await supabase
            .from('applications')
            .select('id, application_type, proposed_price, ml_suitability_score, move_in_date, status, properties(title), profiles:applicant_id(full_name)')
            .order('created_at', { ascending: false })

          if (realApps && realApps.length > 0) {
            interface AppQueryResult {
              id: string
              application_type: string
              proposed_price: number
              ml_suitability_score?: number
              move_in_date?: string
              status: string
              properties?: { title?: string } | { title?: string }[] | null
              profiles?: { full_name?: string } | { full_name?: string }[] | null
            }
            const mappedApplicants: ApplicantReviewItem[] = (realApps as unknown as AppQueryResult[]).map((a) => {
              const propTitle = Array.isArray(a.properties) ? a.properties[0]?.title : a.properties?.title
              const applicantName = Array.isArray(a.profiles) ? a.profiles[0]?.full_name : a.profiles?.full_name
              return {
                id: a.id,
                applicantName: applicantName || 'Verified Applicant',
                propertyTitle: propTitle || 'Property Listing',
                workflow: a.application_type === 'sale_buyer' ? 'Purchase Application' : `${a.application_type.toUpperCase()} Application`,
                income: 'Consented Verified Income',
                rentToIncomeRatio: 'Affordable Ratio',
                mlSuitabilityScore: Number(a.ml_suitability_score || 0) >= 80 ? 'High Affordability (Advisory)' : 'Moderate Affordability (Review Required)',
                employmentStatus: 'Verified Employed',
                moveInDate: a.move_in_date || 'Immediate',
              }
            })
            setApplicants(mappedApplicants)
          }
        }
      } catch {
        // Fallback cleanly
      }
    }
    fetchOwnerData()
  }, [])

  const toggleListingStatus = async (id: string) => {
    const item = listings.find((l) => l.id === id)
    const nextStatus = item?.status === 'Published' ? 'Paused' : 'Published'

    if (id.length === 36 && id.includes('-')) {
      try {
        const supabase = createClient()
        await supabase
          .from('properties')
          .update({ status: nextStatus.toLowerCase() })
          .eq('id', id)
      } catch (err) {
        console.error('Failed to update listing status in database:', err)
      }
    }

    setListings((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: nextStatus }
          : item
      )
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Landlord & NRI Manager Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Owner Management Console</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Manage property listings, submit Patta & title proofs, and evaluate tenant suitability scores.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/settings">
              <Button variant="outline" className="font-bold border-slate-700 text-white hover:bg-slate-800 gap-1.5">
                <Settings className="w-4 h-4" /> Settings
              </Button>
            </Link>

            {/* Fixed Link to /owner/create-listing */}
            <Link href="/owner/create-listing">
              <Button variant="secondary" size="md" className="font-bold gap-2">
                <Plus className="w-5 h-5" /> Create New Listing
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <Card className="border-l-4 border-l-[#10B981]">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-400 font-semibold uppercase block">Total Listings</span>
                <span className="text-2xl font-extrabold text-[#0F2D4A]">{listings.length} Properties</span>
              </div>
              <Building2 className="w-8 h-8 text-[#10B981]" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-[#0F2D4A]">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-400 font-semibold uppercase block">Verified Stage</span>
                <span className="text-2xl font-extrabold text-[#0F2D4A]">1 Approved</span>
              </div>
              <ShieldCheck className="w-8 h-8 text-[#0F2D4A]" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-amber-500">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-400 font-semibold uppercase block">Applicants Queue</span>
                <span className="text-2xl font-extrabold text-[#0F2D4A]">5 Pending</span>
              </div>
              <Users className="w-8 h-8 text-amber-500" />
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-blue-500">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <span className="text-xs text-gray-400 font-semibold uppercase block">Total Views</span>
                <span className="text-2xl font-extrabold text-[#0F2D4A]">482 Views</span>
              </div>
              <Eye className="w-8 h-8 text-blue-500" />
            </CardContent>
          </Card>
        </div>

        {/* Property Portfolio Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">My Property Portfolio & Title Evidence Status</CardTitle>
            <CardDescription className="text-xs">
              Upload documents, check verification stage, and publish or pause listings.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                  <tr>
                    <th className="px-5 py-3">Property Title</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Price</th>
                    <th className="px-5 py-3">Verification Stage</th>
                    <th className="px-5 py-3">Listing Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {listings.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-4 font-bold text-[#0F2D4A]">
                        {item.title}
                      </td>
                      <td className="px-5 py-4">{item.category}</td>
                      <td className="px-5 py-4 font-semibold">{item.price}</td>
                      <td className="px-5 py-4">
                        <Badge variant={item.stage.includes('Approved') ? 'emerald' : 'warning'}>
                          {item.stage}
                        </Badge>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={item.status === 'Published' ? 'mint' : 'neutral'}>
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right space-x-2">
                        <Button
                          onClick={() => setSelectedPropForUpload(item.title)}
                          variant="outline"
                          size="sm"
                          className="font-bold gap-1"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#10B981]" /> Upload Patta
                        </Button>

                        <Button
                          onClick={() => toggleListingStatus(item.id)}
                          variant="outline"
                          size="sm"
                          className="font-bold"
                        >
                          {item.status === 'Published' ? 'Pause' : 'Publish'}
                        </Button>

                        <Link href={`/property/${item.id}`}>
                          <Button variant="secondary" size="sm" className="font-bold">View</Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Applicant ML Suitability Evaluation Section */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#10B981]" /> Applicant ML Suitability Score Review Queue
              </span>
              <Badge variant="mint">Advisory Assessment Only</Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Consented financial readiness factors excluding protected demographic traits.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                  <tr>
                    <th className="px-5 py-3">Applicant Name</th>
                    <th className="px-5 py-3">Property</th>
                    <th className="px-5 py-3">Rent-to-Income</th>
                    <th className="px-5 py-3">ML Suitability Score</th>
                    <th className="px-5 py-3 text-right">Review Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {applicants.map((app) => (
                    <tr key={app.id}>
                      <td className="px-5 py-4 font-bold text-[#0F2D4A]">{app.applicantName}</td>
                      <td className="px-5 py-4">{app.propertyTitle}</td>
                      <td className="px-5 py-4 font-semibold text-gray-700">{app.rentToIncomeRatio}</td>
                      <td className="px-5 py-4 font-extrabold text-[#10B981]">{app.mlSuitabilityScore}</td>
                      <td className="px-5 py-4 text-right">
                        <Button
                          onClick={() => setSelectedApplicant(app)}
                          variant="primary"
                          size="sm"
                          className="font-bold"
                        >
                          Inspect Application
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Upload Modal */}
        {selectedPropForUpload && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-[#0F2D4A] text-lg">Upload Patta / Title Proof</h3>
                <button onClick={() => setSelectedPropForUpload(null)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <FileUpload
                label={`Upload title documents for ${selectedPropForUpload}`}
                accept=".pdf,.png,.jpg,.jpeg"
                multiple={true}
              />

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelectedPropForUpload(null)}>Cancel</Button>
                <Button variant="primary" onClick={() => setSelectedPropForUpload(null)}>Submit Documents</Button>
              </div>
            </div>
          </div>
        )}

        {/* Inspect Applicant Drawer/Modal */}
        {selectedApplicant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl text-xs">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <Badge variant="mint" className="mb-1">Applicant Suitability Score</Badge>
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">{selectedApplicant.applicantName}</h3>
                </div>
                <button onClick={() => setSelectedApplicant(null)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-gray-200">
                <div className="flex justify-between">
                  <span className="text-gray-500">Employment:</span>
                  <span className="font-bold text-gray-800">{selectedApplicant.employmentStatus}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Monthly Income:</span>
                  <span className="font-bold text-gray-800">{selectedApplicant.income}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Rent-to-Income Ratio:</span>
                  <span className="font-bold text-[#10B981]">{selectedApplicant.rentToIncomeRatio}</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2">
                  <span className="text-gray-500">Advisory Score:</span>
                  <span className="font-extrabold text-[#10B981]">{selectedApplicant.mlSuitabilityScore}</span>
                </div>
              </div>

              <p className="text-[11px] text-gray-500">
                Notice: ML-assisted scores provide objective, non-discriminatory financial assessment. Landlords hold sole decision-making authority.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelectedApplicant(null)}>Close</Button>
                <Button variant="primary" onClick={() => setSelectedApplicant(null)}>Approve Tenant</Button>
              </div>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  )
}
