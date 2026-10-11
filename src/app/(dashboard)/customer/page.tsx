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
  Layers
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

export default function CustomerDashboardPage() {
  const [activeTab, setActiveTab] = useState<'applications' | 'favorites' | 'inquiries'>('applications')
  const [userName, setUserName] = useState('Customer')
  const [applications, setApplications] = useState<CustomerApplicationItem[]>([
    {
      id: 'app-1',
      propertyId: 'prop-1',
      propertyTitle: 'Modern 3BHK Apartment (Adyar, Chennai)',
      workflowType: 'Rent Application',
      proposedPrice: '₹ 45,000 / mo',
      status: 'Under Owner Review',
    },
    {
      id: 'app-2',
      propertyId: 'prop-2',
      propertyTitle: 'Prime Commercial Office (Indiranagar, Bangalore)',
      workflowType: 'Commercial Lease',
      proposedPrice: '₹ 120,000 / mo',
      status: 'Documents Requested',
    },
  ])
  const [favoriteCount, setFavoriteCount] = useState(3)
  const [inquiryCount, setInquiryCount] = useState(2)

  React.useEffect(() => {
    async function fetchCustomerData() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (user) {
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

          // Fetch real applications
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
                proposedPrice: `₹ ${Number(a.proposed_price).toLocaleString('en-IN')} / mo`,
                status: a.status === 'approved' ? 'Approved' : a.status === 'rejected' ? 'Rejected' : a.status === 'under_review' ? 'Under Review' : 'Submitted',
              }
            })
            setApplications(mapped)
          }

          // Fetch favorites count
          const { count: favs } = await supabase
            .from('saved_properties')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', user.id)

          if (typeof favs === 'number') {
            setFavoriteCount(favs)
          }

          // Fetch inquiries count
          const { count: inqs } = await supabase
            .from('inquiries')
            .select('*', { count: 'exact', head: true })
            .eq('sender_id', user.id)

          if (typeof inqs === 'number') {
            setInquiryCount(inqs)
          }
        }
      } catch {
        // Fallback cleanly
      }
    }
    fetchCustomerData()
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Welcome Banner */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl space-y-2 relative overflow-hidden flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Customer & Renter Portal
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Welcome Back, {userName}</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Track active property applications, review landlord inquiry replies, and manage saved listings.
            </p>
          </div>

          <Link href="/settings">
            <Button variant="outline" className="font-bold border-slate-700 text-white hover:bg-slate-800 gap-1.5">
              <Settings className="w-4 h-4" /> Account Settings
            </Button>
          </Link>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <button onClick={() => setActiveTab('applications')} className="text-left w-full">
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

          <button onClick={() => setActiveTab('favorites')} className="text-left w-full">
            <Card className={`transition-all ${activeTab === 'favorites' ? 'border-l-4 border-l-rose-500 ring-2 ring-rose-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Saved Favorites</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{favoriteCount} Properties</span>
                </div>
                <Heart className="w-8 h-8 text-rose-500" />
              </CardContent>
            </Card>
          </button>

          <button onClick={() => setActiveTab('inquiries')} className="text-left w-full">
            <Card className={`transition-all ${activeTab === 'inquiries' ? 'border-l-4 border-l-amber-500 ring-2 ring-amber-500/20' : ''}`}>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Inquiries</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">{inquiryCount} Sent</span>
                </div>
                <MessageSquare className="w-8 h-8 text-amber-500" />
              </CardContent>
            </Card>
          </button>

          <Link href="/explore" className="w-full">
            <Card className="hover:border-[#10B981] transition-all">
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <span className="text-xs text-gray-400 font-semibold uppercase block">Explore</span>
                  <span className="text-2xl font-extrabold text-[#0F2D4A]">Browse All</span>
                </div>
                <Building2 className="w-8 h-8 text-blue-500" />
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* Tab 1: APPLICATIONS */}
        {activeTab === 'applications' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>My Active Applications</span>
                <Link href="/explore" className="text-xs text-[#10B981] hover:underline font-semibold">
                  Explore More Properties
                </Link>
              </CardTitle>
              <CardDescription className="text-xs">
                Status tracking for Rent, Lease, and Sale Purchase Readiness applications.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600">
                  <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                    <tr>
                      <th className="px-5 py-3">Property</th>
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
                          <Badge variant={app.status === 'Approved' ? 'emerald' : app.status === 'Rejected' ? 'neutral' : 'warning'}>
                            {app.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <Link href={`/property/${app.propertyId}`}>
                            <Button variant="outline" size="sm">View Listing</Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tab 2: FAVORITES */}
        {activeTab === 'favorites' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span>Saved Favorite Properties</span>
                <Link href="/explore" className="text-xs text-[#10B981] hover:underline font-semibold">
                  Browse More
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-4 bg-slate-50 border border-gray-200 rounded-xl flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-[#0F2D4A]">Modern 3BHK Apartment</h4>
                    <p className="text-gray-500">Adyar, Chennai • ₹ 45,000/mo</p>
                  </div>
                  <Link href="/property/prop-1">
                    <Button variant="primary" size="sm">View Details</Button>
                  </Link>
                </div>

                <div className="p-4 bg-slate-50 border border-gray-200 rounded-xl flex items-center justify-between">
                  <div>
                    <h4 className="font-extrabold text-[#0F2D4A]">Prime Commercial Office</h4>
                    <p className="text-gray-500">Indiranagar, Bangalore • ₹ 120,000/mo</p>
                  </div>
                  <Link href="/property/prop-2">
                    <Button variant="primary" size="sm">View Details</Button>
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tab 3: INQUIRIES */}
        {activeTab === 'inquiries' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Direct Landlord Inquiries Sent</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="p-4 bg-slate-50 border border-gray-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F2D4A]">Inquiry regarding Modern 3BHK Apartment</span>
                  <Badge variant="mint">Replied</Badge>
                </div>
                <p className="text-gray-600">Landlord: &quot;Site visit confirmed for Saturday 11:00 AM.&quot;</p>
              </div>
            </CardContent>
          </Card>
        )}

      </main>

      <Footer />
    </div>
  )
}
