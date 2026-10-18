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
  Settings,
  Wrench,
  MessageSquare,
  AlertCircle,
  FileCheck2,
  Lock
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { FileUpload } from '@/components/ui/FileUpload'
import { createClient } from '@/lib/supabase/client'
import { uploadOwnershipDocument } from '@/lib/supabase/storage'

export interface ApplicantReviewItem {
  id: string
  propertyId?: string
  applicantName: string
  propertyTitle: string
  workflow: string
  income: string
  rentToIncomeRatio: string
  mlSuitabilityScore: string
  employmentStatus: string
  moveInDate: string
  status: string
  notes?: string
}

export interface OwnerPropertyItem {
  id: string
  title: string
  category: string
  price: string
  stage: string
  status: string
  applicantsCount: number
}

export interface OwnerMaintenanceItem {
  id: string
  propertyTitle: string
  category: string
  priority: string
  description: string
  status: string
  createdAt: string
}

export interface OwnerInquiryItem {
  id: string
  propertyTitle: string
  senderPhone?: string
  message: string
  status: string
  createdAt: string
}

export default function OwnerDashboardPage() {
  const [activeTab, setActiveTab] = useState<'listings' | 'applicants' | 'maintenance' | 'inquiries'>('listings')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  
  // Selected modals
  const [selectedPropForUpload, setSelectedPropForUpload] = useState<OwnerPropertyItem | null>(null)
  const [selectedApplicant, setSelectedApplicant] = useState<ApplicantReviewItem | null>(null)
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)
  const [uploadSuccess, setUploadSuccess] = useState(false)

  // Portfolio state
  const [listings, setListings] = useState<OwnerPropertyItem[]>([])
  const [applicants, setApplicants] = useState<ApplicantReviewItem[]>([])
  const [maintenanceTickets, setMaintenanceTickets] = useState<OwnerMaintenanceItem[]>([])
  const [inquiries, setInquiries] = useState<OwnerInquiryItem[]>([])

  React.useEffect(() => {
    async function fetchOwnerData() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (user) {
          setCurrentUserId(user.id)

          // 1. Fetch properties owned by user
          const { data: userProps } = await supabase
            .from('properties')
            .select('id, title, category, listing_type, price, verification_stage, status')
            .eq('owner_id', user.id)
            .order('created_at', { ascending: false })

          if (userProps && userProps.length > 0) {
            const mappedListings: OwnerPropertyItem[] = userProps.map((p) => ({
              id: p.id,
              title: p.title,
              category: `${p.category.toUpperCase()} (${p.listing_type.toUpperCase()})`,
              price: `₹ ${Number(p.price).toLocaleString('en-IN')}`,
              stage: p.verification_stage === 'approved' ? 'Stage 5: Approved' : 'Stage 2: Evidence Submitted',
              status: p.status === 'published' ? 'Published' : p.status === 'rejected' ? 'Rejected' : 'Under Review',
              applicantsCount: 0,
            }))
            setListings(mappedListings)

            const propIds = userProps.map((p) => p.id)

            // 2. Fetch applications for these properties
            const { data: realApps } = await supabase
              .from('applications')
              .select('id, property_id, application_type, proposed_price, ml_suitability_score, move_in_date, status, notes, properties(title), profiles:applicant_id(full_name)')
              .in('property_id', propIds)
              .order('created_at', { ascending: false })

            if (realApps && realApps.length > 0) {
              interface AppQueryResult {
                id: string
                property_id: string
                application_type: string
                proposed_price: number
                ml_suitability_score?: number
                move_in_date?: string
                status: string
                notes?: string
                properties?: { title?: string } | { title?: string }[] | null
                profiles?: { full_name?: string } | { full_name?: string }[] | null
              }
              const mappedApplicants: ApplicantReviewItem[] = (realApps as unknown as AppQueryResult[]).map((a) => {
                const propTitle = Array.isArray(a.properties) ? a.properties[0]?.title : a.properties?.title
                const applicantName = Array.isArray(a.profiles) ? a.profiles[0]?.full_name : a.profiles?.full_name
                const score = Number(a.ml_suitability_score || 0)
                return {
                  id: a.id,
                  propertyId: a.property_id,
                  applicantName: applicantName || 'Verified Applicant',
                  propertyTitle: propTitle || 'Property Listing',
                  workflow: a.application_type === 'sale_buyer' ? 'Purchase Application' : `${a.application_type.toUpperCase()} Application`,
                  income: 'Consented Verified Income',
                  rentToIncomeRatio: 'Affordable Ratio',
                  mlSuitabilityScore: score >= 80 ? `High Affordability (${score}/100)` : `Moderate (${score}/100)`,
                  employmentStatus: 'Verified Employed',
                  moveInDate: a.move_in_date || 'Immediate',
                  status: a.status,
                  notes: a.notes,
                }
              })
              setApplicants(mappedApplicants)
            }

            // 3. Fetch maintenance requests for owner's properties
            const { data: maintRows } = await supabase
              .from('maintenance_requests')
              .select('id, category, priority, description, status, created_at, properties(title)')
              .in('property_id', propIds)
              .order('created_at', { ascending: false })

            if (maintRows && maintRows.length > 0) {
              interface MaintQueryResult {
                id: string
                category: string
                priority: string
                description: string
                status: string
                created_at: string
                properties?: { title?: string } | { title?: string }[] | null
              }
              const mappedMaint: OwnerMaintenanceItem[] = (maintRows as unknown as MaintQueryResult[]).map((m) => {
                const pTitle = Array.isArray(m.properties) ? m.properties[0]?.title : m.properties?.title
                return {
                  id: m.id,
                  propertyTitle: pTitle || 'Property Unit',
                  category: m.category,
                  priority: m.priority,
                  description: m.description,
                  status: m.status,
                  createdAt: new Date(m.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
                }
              })
              setMaintenanceTickets(mappedMaint)
            }

            // 4. Fetch inquiries received for owner
            const { data: inqRows } = await supabase
              .from('inquiries')
              .select('id, message, contact_phone, status, created_at, properties(title)')
              .eq('recipient_id', user.id)
              .order('created_at', { ascending: false })

            if (inqRows && inqRows.length > 0) {
              interface InqQueryResult {
                id: string
                message: string
                contact_phone?: string
                status: string
                created_at: string
                properties?: { title?: string } | { title?: string }[] | null
              }
              const mappedInqs: OwnerInquiryItem[] = (inqRows as unknown as InqQueryResult[]).map((inq) => {
                const pTitle = Array.isArray(inq.properties) ? inq.properties[0]?.title : inq.properties?.title
                return {
                  id: inq.id,
                  propertyTitle: pTitle || 'Property Listing',
                  senderPhone: inq.contact_phone,
                  message: inq.message,
                  status: inq.status,
                  createdAt: new Date(inq.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
                }
              })
              setInquiries(mappedInqs)
            }
          }
        }
      } catch (err) {
        console.error('Owner dashboard data fetch error:', err)
      }
    }
    fetchOwnerData()
  }, [])

  // Toggle listing status between published and paused
  const toggleListingStatus = async (id: string) => {
    const item = listings.find((l) => l.id === id)
    const nextStatus = item?.status === 'Published' ? 'paused' : 'published'

    if (id.length === 36 && id.includes('-')) {
      try {
        const supabase = createClient()
        await supabase
          .from('properties')
          .update({ status: nextStatus })
          .eq('id', id)
      } catch (err) {
        console.error('Failed to update listing status:', err)
      }
    }

    setListings((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: nextStatus === 'published' ? 'Published' : 'Paused' }
          : item
      )
    )
  }

  // Handle tenant application decision (approve / reject)
  const handleUpdateApplicationStatus = async (appId: string, newStatus: 'approved' | 'rejected') => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('applications')
        .update({ status: newStatus })
        .eq('id', appId)

      if (error) throw error

      setApplicants((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: newStatus } : a))
      )
      setSelectedApplicant(null)
    } catch (err) {
      console.error('Failed to update application status:', err)
    }
  }

  // Handle maintenance ticket status update
  const handleUpdateMaintenanceStatus = async (ticketId: string, nextStatus: 'in_progress' | 'resolved') => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('maintenance_requests')
        .update({ status: nextStatus })
        .eq('id', ticketId)

      if (error) throw error

      setMaintenanceTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t))
      )
    } catch (err) {
      console.error('Failed to update maintenance status:', err)
    }
  }

  // Handle Patta / Title Deed upload for an existing property
  const handleUploadPatta = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPropForUpload || uploadFiles.length === 0 || !currentUserId) return
    setIsUploadingDoc(true)

    try {
      const supabase = createClient()
      for (const file of uploadFiles) {
        const uploadRes = await uploadOwnershipDocument(file, currentUserId, selectedPropForUpload.id)
        if (uploadRes.path) {
          await supabase.from('property_documents').insert({
            property_id: selectedPropForUpload.id,
            owner_id: currentUserId,
            document_type: 'patta',
            document_url: uploadRes.path,
            verification_status: 'pending',
          })
        }
      }
      setUploadSuccess(true)
    } catch (err) {
      console.error('Failed to upload property title documents:', err)
    } finally {
      setIsUploadingDoc(false)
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
              Landlord & NRI Manager Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Owner Management Console</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Manage property listings, submit Patta & title proofs, inspect tenant suitability, and resolve maintenance tickets.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/settings">
              <Button variant="outline" className="font-bold border-slate-700 text-white hover:bg-slate-800 gap-1.5">
                <Settings className="w-4 h-4" /> Settings
              </Button>
            </Link>

            <Link href="/owner/create-listing">
              <Button variant="secondary" size="md" className="font-bold gap-2 shadow-sm">
                <Plus className="w-5 h-5" /> Create New Listing
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <button onClick={() => setActiveTab('listings')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'listings' ? 'border-l-4 border-l-[#10B981] ring-2 ring-[#10B981]/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">My Listings</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{listings.length} Properties</span>
                </div>
                <Building2 className="w-8 h-8 text-[#10B981]" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('applicants')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'applicants' ? 'border-l-4 border-l-amber-500 ring-2 ring-amber-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Applications</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{applicants.length} Received</span>
                </div>
                <Users className="w-8 h-8 text-amber-500" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('maintenance')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'maintenance' ? 'border-l-4 border-l-blue-500 ring-2 ring-blue-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Maintenance</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{maintenanceTickets.length} Tickets</span>
                </div>
                <Wrench className="w-8 h-8 text-blue-500" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('inquiries')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'inquiries' ? 'border-l-4 border-l-purple-500 ring-2 ring-purple-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Inquiries</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{inquiries.length} Messages</span>
                </div>
                <MessageSquare className="w-8 h-8 text-purple-500" />
              </CardContent>
            </Card>
          </button>
        </div>

        {/* Tab 1: LISTINGS */}
        {activeTab === 'listings' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Property Portfolio & Title Evidence Status</CardTitle>
                  <CardDescription className="text-xs">
                    Inspect verification stages, upload title deeds, and publish or pause listings.
                  </CardDescription>
                </div>
                <Link href="/owner/create-listing">
                  <Button variant="secondary" size="sm" className="font-bold gap-1">
                    <Plus className="w-4 h-4" /> Add Listing
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {listings.length > 0 ? (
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
                              onClick={() => {
                                setSelectedPropForUpload(item)
                                setUploadSuccess(false)
                                setUploadFiles([])
                              }}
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

                            <Link href={`/owner/create-listing?edit=${item.id}`}>
                              <Button variant="outline" size="sm" className="font-bold">Edit</Button>
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <Building2 className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No properties listed yet.</p>
                  <p className="text-xs text-gray-500">Create your first verified property listing using our listing wizard.</p>
                  <Link href="/owner/create-listing" className="inline-block pt-2">
                    <Button variant="primary" size="sm">Create First Listing</Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 2: APPLICANTS */}
        {activeTab === 'applicants' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#10B981]" /> Tenant Application Review Queue ({applicants.length})
                </span>
                <Badge variant="mint">Objective Decision Support</Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Review financial affordability assessments and approve or decline incoming tenant applications.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {applicants.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Applicant Name</th>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Affordability Score</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Review Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {applicants.map((app) => (
                        <tr key={app.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">{app.applicantName}</td>
                          <td className="px-5 py-4">{app.propertyTitle}</td>
                          <td className="px-5 py-4 font-extrabold text-[#10B981]">{app.mlSuitabilityScore}</td>
                          <td className="px-5 py-4">
                            <Badge variant={app.status === 'approved' ? 'emerald' : app.status === 'rejected' ? 'neutral' : 'warning'}>
                              {app.status.toUpperCase()}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Button
                              onClick={() => setSelectedApplicant(app)}
                              variant="primary"
                              size="sm"
                              className="font-bold"
                            >
                              Inspect Details
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <Users className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No tenant applications received yet.</p>
                  <p className="text-xs text-gray-500">Applications submitted by interested renters will appear here for review.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 3: MAINTENANCE TICKETS */}
        {activeTab === 'maintenance' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Wrench className="w-5 h-5 text-blue-600" /> Maintenance Tickets for Your Properties ({maintenanceTickets.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Tenant-reported property repairs categorized by trade domain.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {maintenanceTickets.length > 0 ? (
                maintenanceTickets.map((t) => (
                  <div key={t.id} className="p-4 bg-white border border-gray-200 rounded-2xl space-y-3 text-xs">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-[#0F2D4A]">{t.propertyTitle}</span>
                        <Badge variant="neutral" className="uppercase font-bold">{t.category}</Badge>
                        <Badge variant={t.priority === 'urgent' ? 'danger' : t.priority === 'high' ? 'warning' : 'neutral'} className="uppercase">
                          {t.priority} Priority
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-[10px]">{t.createdAt}</span>
                        <Badge variant={t.status === 'resolved' ? 'emerald' : t.status === 'in_progress' ? 'warning' : 'neutral'}>
                          {t.status.toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-gray-700 bg-slate-50 p-2.5 rounded-xl border border-gray-100">{t.description}</p>
                    <div className="flex justify-end gap-2 pt-1">
                      {t.status !== 'in_progress' && t.status !== 'resolved' && (
                        <Button
                          onClick={() => handleUpdateMaintenanceStatus(t.id, 'in_progress')}
                          variant="outline"
                          size="sm"
                          className="font-bold"
                        >
                          Mark In Progress
                        </Button>
                      )}
                      {t.status !== 'resolved' && (
                        <Button
                          onClick={() => handleUpdateMaintenanceStatus(t.id, 'resolved')}
                          variant="secondary"
                          size="sm"
                          className="font-bold"
                        >
                          Mark Resolved
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center space-y-2">
                  <Wrench className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No maintenance tickets logged for your units.</p>
                  <p className="text-xs text-gray-500">Tickets submitted by tenants will appear here.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 4: INQUIRIES */}
        {activeTab === 'inquiries' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-purple-600" /> Incoming Inquiries & Site Visit Requests ({inquiries.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Prospective renter and buyer messages dispatched from listing pages.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {inquiries.length > 0 ? (
                inquiries.map((inq) => (
                  <div key={inq.id} className="p-4 bg-white border border-gray-200 rounded-2xl space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0F2D4A]">{inq.propertyTitle}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-400 text-[10px]">{inq.createdAt}</span>
                        <Badge variant="mint">{inq.status.toUpperCase()}</Badge>
                      </div>
                    </div>
                    {inq.senderPhone && (
                      <p className="text-[11px] text-gray-500">
                        Contact Phone: <strong className="text-gray-800">{inq.senderPhone}</strong>
                      </p>
                    )}
                    <p className="text-gray-700 bg-gray-50 p-2.5 rounded-xl border border-gray-100">{inq.message}</p>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center space-y-2">
                  <MessageSquare className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No inquiries received yet.</p>
                  <p className="text-xs text-gray-500">Messages sent by prospective tenants will show up here.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Upload Patta / Title Proof Modal */}
        {selectedPropForUpload && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">Upload Patta / Title Deed</h3>
                </div>
                <button onClick={() => setSelectedPropForUpload(null)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {uploadSuccess ? (
                <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" />
                  <h4 className="font-extrabold text-[#0F2D4A] text-base">Documents Uploaded to Secure Vault</h4>
                  <p className="text-gray-600">
                    Title evidence saved to private Supabase Storage vault. System moderators will cross-reference extracted survey numbers.
                  </p>
                  <Button variant="outline" size="sm" className="mt-2 font-bold w-full" onClick={() => setSelectedPropForUpload(null)}>
                    Done
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleUploadPatta} className="space-y-4">
                  <p className="text-gray-600">
                    Upload official Patta certificate, Encumbrance Certificate (EC), or Sale Deed for <strong>&quot;{selectedPropForUpload.title}&quot;</strong>.
                  </p>

                  <FileUpload
                    label="Official Title Proof (PDF, PNG, JPG)"
                    accept=".pdf,.png,.jpg,.jpeg"
                    multiple={true}
                    onFilesSelected={(files) => setUploadFiles((prev) => [...prev, ...files])}
                    helperText="Uploaded to private, encrypted ownership-documents bucket."
                  />

                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                    <Button type="button" variant="outline" onClick={() => setSelectedPropForUpload(null)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isUploadingDoc || uploadFiles.length === 0}
                      className="font-bold"
                    >
                      {isUploadingDoc ? 'Encrypting & Uploading...' : 'Upload to Vault'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Inspect Applicant Drawer / Decision Modal */}
        {selectedApplicant && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <Badge variant="mint" className="mb-1">Application Decision Support</Badge>
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">{selectedApplicant.applicantName}</h3>
                </div>
                <button onClick={() => setSelectedApplicant(null)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-gray-200">
                <div className="flex justify-between">
                  <span className="text-gray-500">Applied Property:</span>
                  <span className="font-bold text-gray-800">{selectedApplicant.propertyTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Move-in Date:</span>
                  <span className="font-bold text-gray-800">{selectedApplicant.moveInDate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Affordability Score:</span>
                  <span className="font-extrabold text-[#10B981]">{selectedApplicant.mlSuitabilityScore}</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2">
                  <span className="text-gray-500">Current Decision Status:</span>
                  <Badge variant={selectedApplicant.status === 'approved' ? 'emerald' : selectedApplicant.status === 'rejected' ? 'neutral' : 'warning'}>
                    {selectedApplicant.status.toUpperCase()}
                  </Badge>
                </div>
                {selectedApplicant.notes && (
                  <div className="pt-1 border-t border-gray-100">
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Applicant Note:</span>
                    <p className="text-gray-700 italic">{selectedApplicant.notes}</p>
                  </div>
                )}
              </div>

              <p className="text-[11px] text-gray-500 leading-relaxed">
                Objective advisory scoring based on consented financial factors. Does not evaluate moral character or protected demographic attributes.
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <Button variant="outline" onClick={() => setSelectedApplicant(null)}>
                  Close
                </Button>

                <div className="flex gap-2">
                  {selectedApplicant.status !== 'rejected' && (
                    <Button
                      variant="outline"
                      className="text-rose-600 hover:bg-rose-50 font-bold"
                      onClick={() => handleUpdateApplicationStatus(selectedApplicant.id, 'rejected')}
                    >
                      Decline Application
                    </Button>
                  )}
                  {selectedApplicant.status !== 'approved' && (
                    <Button
                      variant="primary"
                      className="font-bold"
                      onClick={() => handleUpdateApplicationStatus(selectedApplicant.id, 'approved')}
                    >
                      Approve Tenant
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  )
}
