'use client'

import React, { useState } from 'react'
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
  Layers,
  Wrench,
  Sparkles,
  Plus,
  AlertCircle,
  Clock,
  CheckCircle2,
  X
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { createClient } from '@/lib/supabase/client'

export interface CustomerApplicationItem {
  id: string
  propertyId: string
  propertyTitle: string
  workflowType: string
  proposedPrice: string
  status: string
}

export interface CustomerFavoriteItem {
  id: string
  propertyId: string
  title: string
  city: string
  price: string
  imageUrl: string
}

export interface CustomerInquiryItem {
  id: string
  propertyTitle: string
  message: string
  status: string
  createdAt: string
}

export interface CustomerMaintenanceItem {
  id: string
  propertyTitle: string
  category: string
  priority: string
  description: string
  status: string
  createdAt: string
}

export default function CustomerDashboardPage() {
  const [activeTab, setActiveTab] = useState<'applications' | 'favorites' | 'inquiries' | 'maintenance'>('applications')
  const [userName, setUserName] = useState('Customer')
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  
  const [applications, setApplications] = useState<CustomerApplicationItem[]>([])
  const [favorites, setFavorites] = useState<CustomerFavoriteItem[]>([])
  const [inquiries, setInquiries] = useState<CustomerInquiryItem[]>([])
  const [maintenanceTickets, setMaintenanceTickets] = useState<CustomerMaintenanceItem[]>([])

  // Maintenance Ticket Modal State
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false)
  const [ticketPropertyId, setTicketPropertyId] = useState('')
  const [ticketDescription, setTicketDescription] = useState('')
  const [ticketCategory, setTicketCategory] = useState('plumbing')
  const [ticketPriority, setTicketPriority] = useState('medium')
  const [isAnalyzingMaint, setIsAnalyzingMaint] = useState(false)
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false)
  const [ticketSuccess, setTicketSuccess] = useState(false)
  const [userPropertiesList, setUserPropertiesList] = useState<{ id: string; title: string }[]>([])

  React.useEffect(() => {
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
          } else if (user.user_metadata?.full_name) {
            setUserName(user.user_metadata.full_name)
          }

          // 1. Fetch real applications
          const { data: myApps } = await supabase
            .from('applications')
            .select('id, property_id, application_type, proposed_price, status, properties(id, title, city, price)')
            .eq('applicant_id', user.id)
            .order('created_at', { ascending: false })

          if (myApps && myApps.length > 0) {
            interface AppRow {
              id: string
              property_id: string
              application_type: string
              proposed_price: number
              status: string
              properties?: { id?: string; title?: string; city?: string } | { id?: string; title?: string; city?: string }[] | null
            }
            const mapped: CustomerApplicationItem[] = (myApps as unknown as AppRow[]).map((a) => {
              const prop = Array.isArray(a.properties) ? a.properties[0] : a.properties
              const propTitle = prop?.title ? `${prop.title} (${prop.city})` : 'Property Listing'
              return {
                id: a.id,
                propertyId: a.property_id,
                propertyTitle: propTitle,
                workflowType: a.application_type === 'sale_buyer' ? 'Purchase Readiness' : `${a.application_type.toUpperCase()} Application`,
                proposedPrice: `₹ ${Number(a.proposed_price).toLocaleString('en-IN')}`,
                status: a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : a.status === 'under_review' ? 'Under Review' : 'Submitted',
              }
            })
            setApplications(mapped)

            // Extract applied properties for maintenance selection
            const propMap = new Map<string, string>()
            ;(myApps as unknown as AppRow[]).forEach((a) => {
              const prop = Array.isArray(a.properties) ? a.properties[0] : a.properties
              if (prop?.id && prop?.title) propMap.set(prop.id, prop.title)
            })
            setUserPropertiesList(Array.from(propMap.entries()).map(([id, title]) => ({ id, title })))
            if (propMap.size > 0 && !ticketPropertyId) {
              setTicketPropertyId(Array.from(propMap.keys())[0])
            }
          }

          // 2. Fetch real saved properties (favorites)
          const { data: savedProps } = await supabase
            .from('saved_properties')
            .select('id, property_id, properties(id, title, city, price, listing_type, property_images(image_url))')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })

          if (savedProps && savedProps.length > 0) {
            interface FavRow {
              id: string
              property_id: string
              properties?: {
                id?: string
                title?: string
                city?: string
                price?: number
                listing_type?: string
                property_images?: Array<{ image_url: string }>
              } | null
            }
            const mappedFavs: CustomerFavoriteItem[] = (savedProps as unknown as FavRow[]).map((s) => {
              const prop = s.properties
              const imgUrl = prop?.property_images?.[0]?.image_url || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=800&q=80'
              return {
                id: s.id,
                propertyId: prop?.id || s.property_id,
                title: prop?.title || 'Saved Property',
                city: prop?.city || 'Tamil Nadu',
                price: `₹ ${Number(prop?.price || 0).toLocaleString('en-IN')}${prop?.listing_type === 'rent' ? '/mo' : ''}`,
                imageUrl: imgUrl,
              }
            })
            setFavorites(mappedFavs)
          }

          // 3. Fetch real inquiries sent
          const { data: userInqs } = await supabase
            .from('inquiries')
            .select('id, message, status, created_at, properties(title)')
            .eq('sender_id', user.id)
            .order('created_at', { ascending: false })

          if (userInqs && userInqs.length > 0) {
            interface InqRow {
              id: string
              message: string
              status: string
              created_at: string
              properties?: { title?: string } | { title?: string }[] | null
            }
            const mappedInqs: CustomerInquiryItem[] = (userInqs as unknown as InqRow[]).map((inq) => {
              const prop = Array.isArray(inq.properties) ? inq.properties[0] : inq.properties
              return {
                id: inq.id,
                propertyTitle: prop?.title || 'Property Listing',
                message: inq.message,
                status: inq.status,
                createdAt: new Date(inq.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
              }
            })
            setInquiries(mappedInqs)
          }

          // 4. Fetch real maintenance requests
          const { data: userMaint } = await supabase
            .from('maintenance_requests')
            .select('id, category, priority, description, status, created_at, properties(title)')
            .eq('requested_by', user.id)
            .order('created_at', { ascending: false })

          if (userMaint && userMaint.length > 0) {
            interface MaintRow {
              id: string
              category: string
              priority: string
              description: string
              status: string
              created_at: string
              properties?: { title?: string } | { title?: string }[] | null
            }
            const mappedMaint: CustomerMaintenanceItem[] = (userMaint as unknown as MaintRow[]).map((m) => {
              const prop = Array.isArray(m.properties) ? m.properties[0] : m.properties
              return {
                id: m.id,
                propertyTitle: prop?.title || 'Residential Unit',
                category: m.category,
                priority: m.priority,
                description: m.description,
                status: m.status,
                createdAt: new Date(m.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
              }
            })
            setMaintenanceTickets(mappedMaint)
          }
        }
      } catch (err) {
        console.error('Customer dashboard load error:', err)
      }
    }
    fetchCustomerData()
  }, [])

  // Analyze maintenance description with ML endpoint
  const handleAnalyzeMaintenance = async () => {
    if (!ticketDescription.trim()) return
    setIsAnalyzingMaint(true)
    try {
      const res = await fetch('/api/ml/categorize-maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: ticketDescription }),
      })
      if (res.ok) {
        const data = await res.json()
        if (data.category) setTicketCategory(data.category)
        if (data.suggested_priority) setTicketPriority(data.suggested_priority)
      }
    } catch {
      // Keep manual values
    } finally {
      setIsAnalyzingMaint(false)
    }
  }

  // Submit maintenance ticket to Supabase
  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentUserId || !ticketDescription.trim()) return
    setIsSubmittingTicket(true)

    try {
      const supabase = createClient()
      
      // Determine target property
      let targetPropId = ticketPropertyId
      if (!targetPropId) {
        const { data: anyP } = await supabase.from('properties').select('id').limit(1).maybeSingle()
        if (anyP) targetPropId = anyP.id
      }

      if (targetPropId) {
        const { data: newTicket, error: ticketErr } = await supabase
          .from('maintenance_requests')
          .insert({
            property_id: targetPropId,
            requested_by: currentUserId,
            category: ticketCategory,
            priority: ticketPriority,
            description: ticketDescription,
            status: 'open',
          })
          .select('id, category, priority, description, status, created_at, properties(title)')
          .single()

        if (ticketErr) throw ticketErr

        if (newTicket) {
          interface InsertedRow {
            id: string
            category: string
            priority: string
            description: string
            status: string
            created_at: string
            properties?: { title?: string } | { title?: string }[] | null
          }
          const row = newTicket as unknown as InsertedRow
          const pTitle = Array.isArray(row.properties) ? row.properties[0]?.title : row.properties?.title
          setMaintenanceTickets((prev) => [
            {
              id: row.id,
              propertyTitle: pTitle || 'Residential Unit',
              category: row.category,
              priority: row.priority,
              description: row.description,
              status: row.status,
              createdAt: new Date(row.created_at).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' }),
            },
            ...prev,
          ])
        }

        // Notify user of ticket creation
        await supabase.from('notifications').insert({
          user_id: currentUserId,
          title: 'Maintenance Ticket Logged',
          message: `Ticket for "${ticketCategory}" issue logged with priority "${ticketPriority}". Landlord has been alerted.`,
          type: 'info',
        })

        setTicketSuccess(true)
      }
    } catch (err) {
      console.error('Failed to submit maintenance ticket:', err)
    } finally {
      setIsSubmittingTicket(false)
    }
  }

  const handleWithdrawApplication = async (appId: string) => {
    if (!confirm('Are you sure you want to withdraw this application?')) return
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from('applications')
        .update({ status: 'withdrawn' })
        .eq('id', appId)

      if (error) throw error

      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: 'Withdrawn' } : a))
      )
    } catch (err) {
      console.error('Failed to withdraw application:', err)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl space-y-2 relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Customer & Renter Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome Back, {userName}</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Track live property applications, inspect saved favorites, communicate with owners, and log maintenance tickets.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={() => {
                setTicketSuccess(false)
                setTicketDescription('')
                setIsTicketModalOpen(true)
              }}
              variant="secondary"
              className="font-bold gap-1.5 shadow-sm"
            >
              <Wrench className="w-4 h-4" /> Request Maintenance
            </Button>

            <Link href="/settings">
              <Button variant="outline" className="font-bold border-slate-700 text-white hover:bg-slate-800 gap-1.5">
                <Settings className="w-4 h-4" /> Account Settings
              </Button>
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <button onClick={() => setActiveTab('applications')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'applications' ? 'border-l-4 border-l-[#10B981] ring-2 ring-[#10B981]/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Applications</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{applications.length} Active</span>
                </div>
                <FileCheck className="w-8 h-8 text-[#10B981]" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('favorites')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'favorites' ? 'border-l-4 border-l-rose-500 ring-2 ring-rose-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Saved Favorites</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{favorites.length} Saved</span>
                </div>
                <Heart className="w-8 h-8 text-rose-500" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('inquiries')} className="text-left w-full cursor-pointer">
            <Card className={`transition-all ${activeTab === 'inquiries' ? 'border-l-4 border-l-amber-500 ring-2 ring-amber-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Inquiries</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{inquiries.length} Sent</span>
                </div>
                <MessageSquare className="w-8 h-8 text-amber-500" />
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
        </div>

        {/* Tab 1: APPLICATIONS */}
        {activeTab === 'applications' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>My Active Property Applications</span>
                <Link href="/explore" className="text-xs text-[#10B981] hover:underline font-semibold">
                  Explore More Properties
                </Link>
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time status tracking for rent, lease, and sale purchase applications.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {applications.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property Title</th>
                        <th className="px-5 py-3">Workflow Type</th>
                        <th className="px-5 py-3">Proposed Price</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {applications.map((app) => (
                        <tr key={app.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">
                            {app.propertyTitle}
                          </td>
                          <td className="px-5 py-4">
                            <Badge variant="mint">{app.workflowType}</Badge>
                          </td>
                          <td className="px-5 py-4 font-semibold">{app.proposedPrice}</td>
                          <td className="px-5 py-4">
                            <Badge variant={app.status === 'Approved' ? 'emerald' : app.status === 'Rejected' || app.status === 'Withdrawn' ? 'neutral' : 'warning'}>
                              {app.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right space-x-2">
                            <Link href={`/property/${app.propertyId}`}>
                              <Button variant="outline" size="sm">View Listing</Button>
                            </Link>
                            {app.status !== 'Approved' && app.status !== 'Rejected' && app.status !== 'Withdrawn' && (
                              <Button
                                onClick={() => handleWithdrawApplication(app.id)}
                                variant="outline"
                                size="sm"
                                className="text-gray-500 hover:text-rose-600 hover:border-rose-300"
                              >
                                Withdraw
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <FileCheck className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No active applications submitted yet.</p>
                  <p className="text-xs text-gray-500">Explore verified listings and submit your tenant application with confidence.</p>
                  <Link href="/explore" className="inline-block pt-2">
                    <Button variant="primary" size="sm">Browse Listings</Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 2: FAVORITES */}
        {activeTab === 'favorites' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Favorite Properties ({favorites.length})</span>
                <Link href="/explore" className="text-xs text-[#10B981] hover:underline font-semibold">
                  Browse More
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {favorites.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  {favorites.map((fav) => (
                    <div key={fav.id} className="p-4 bg-white border border-gray-200 rounded-2xl flex flex-col justify-between shadow-2xs hover:shadow-md transition-all space-y-3">
                      <div className="flex gap-3">
                        <img src={fav.imageUrl} alt={fav.title} className="w-20 h-16 rounded-xl object-cover shrink-0 bg-slate-100" />
                        <div className="space-y-1">
                          <h4 className="font-extrabold text-[#0F2D4A] line-clamp-1">{fav.title}</h4>
                          <p className="text-gray-500 text-[11px]">{fav.city}</p>
                          <p className="font-extrabold text-[#10B981]">{fav.price}</p>
                        </div>
                      </div>
                      <Link href={`/property/${fav.propertyId}`} className="block">
                        <Button variant="primary" size="sm" className="w-full font-bold">View Details</Button>
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center space-y-2">
                  <Heart className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No saved favorite properties yet.</p>
                  <p className="text-xs text-gray-500">Click the heart icon on any listing to bookmark it here for later.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 3: INQUIRIES */}
        {activeTab === 'inquiries' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Direct Landlord Inquiries Sent ({inquiries.length})</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Inquiries dispatched to verified property owners via PropNexa messaging.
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
                        <Badge variant={inq.status === 'replied' ? 'emerald' : inq.status === 'read' ? 'mint' : 'warning'}>
                          {inq.status.toUpperCase()}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-gray-600 bg-gray-50 p-2.5 rounded-xl border border-gray-100">{inq.message}</p>
                  </div>
                ))
              ) : (
                <div className="p-8 text-center space-y-2">
                  <MessageSquare className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No inquiries sent yet.</p>
                  <p className="text-xs text-gray-500">You can message landlords directly from any property page.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Tab 4: MAINTENANCE TICKETS */}
        {activeTab === 'maintenance' && (
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-blue-600" /> Maintenance & Repair Requests ({maintenanceTickets.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    NLP-categorized repair tickets with priority triage SLAs.
                  </CardDescription>
                </div>
                <Button
                  onClick={() => {
                    setTicketSuccess(false)
                    setTicketDescription('')
                    setIsTicketModalOpen(true)
                  }}
                  variant="primary"
                  size="sm"
                  className="font-bold gap-1"
                >
                  <Plus className="w-4 h-4" /> New Ticket
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {maintenanceTickets.length > 0 ? (
                maintenanceTickets.map((t) => (
                  <div key={t.id} className="p-4 bg-white border border-gray-200 rounded-2xl space-y-2 text-xs">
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
                  </div>
                ))
              ) : (
                <div className="p-8 text-center space-y-2">
                  <Wrench className="w-10 h-10 text-gray-300 mx-auto" />
                  <p className="text-xs font-bold text-gray-700">No maintenance tickets logged.</p>
                  <p className="text-xs text-gray-500">Report plumbing, electrical, HVAC, or structural issues easily.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Maintenance Ticket Creation Modal */}
        {isTicketModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-blue-600" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">Log Maintenance Request</h3>
                </div>
                <button onClick={() => setIsTicketModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {ticketSuccess ? (
                <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-2xl text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" />
                  <h4 className="font-extrabold text-[#0F2D4A] text-base">Ticket Submitted Successfully</h4>
                  <p className="text-gray-600">
                    Your landlord has been alerted and will coordinate repair personnel according to urgency triage.
                  </p>
                  <Button variant="outline" size="sm" className="mt-2 font-bold w-full" onClick={() => setIsTicketModalOpen(false)}>
                    Close
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmitTicket} className="space-y-4">
                  {userPropertiesList.length > 0 && (
                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">Select Property</label>
                      <select
                        value={ticketPropertyId}
                        onChange={(e) => setTicketPropertyId(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      >
                        {userPropertiesList.map((p) => (
                          <option key={p.id} value={p.id}>{p.title}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-bold text-gray-700 block mb-1">Issue Description</label>
                    <textarea
                      rows={3}
                      value={ticketDescription}
                      onChange={(e) => setTicketDescription(e.target.value)}
                      placeholder="e.g. Water leak beneath the kitchen sink causing puddles, or circuit breaker tripping when geyser turns on..."
                      required
                      className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={handleAnalyzeMaintenance}
                        disabled={isAnalyzingMaint || !ticketDescription.trim()}
                        className="text-[11px] text-[#10B981] hover:underline font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {isAnalyzingMaint ? 'Analyzing with ML...' : 'Auto-classify category with AI'}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">Trade Category</label>
                      <select
                        value={ticketCategory}
                        onChange={(e) => setTicketCategory(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      >
                        <option value="plumbing">Plumbing</option>
                        <option value="electrical">Electrical</option>
                        <option value="hvac">HVAC / Cooling</option>
                        <option value="structural">Structural / Carpentry</option>
                        <option value="other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-700 block mb-1">Urgency Priority</label>
                      <select
                        value={ticketPriority}
                        onChange={(e) => setTicketPriority(e.target.value)}
                        className="w-full px-3 py-2 text-xs border border-gray-200 rounded-xl bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                      >
                        <option value="low">Low (Routine)</option>
                        <option value="medium">Medium (Standard)</option>
                        <option value="high">High (Prompt Attention)</option>
                        <option value="urgent">Urgent (Emergency)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                    <Button type="button" variant="outline" size="sm" onClick={() => setIsTicketModalOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm" disabled={isSubmittingTicket} className="font-bold">
                      {isSubmittingTicket ? 'Logging Ticket...' : 'Submit Request'}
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
