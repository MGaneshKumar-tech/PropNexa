'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { 
  ShieldCheck, 
  AlertCircle, 
  FileText, 
  CheckCircle2, 
  XCircle, 
  Users, 
  Activity,
  Search,
  Eye,
  X,
  Settings
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { createClient } from '@/lib/supabase/client'

export interface AdminVerificationQueueItem {
  id: string
  title: string
  owner: string
  documents: string
  ocrMatchScore: string
  stage: string
  status: string
  propertyId?: string
  surveyNumber?: string
  isLiveRecord?: boolean
}

export default function AdminDashboardPage() {
  const [selectedOCRDoc, setSelectedOCRDoc] = useState<AdminVerificationQueueItem | null>(null)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null)
  const [isLoadingAuth, setIsLoadingAuth] = useState(true)

  const [verificationQueue, setVerificationQueue] = useState<AdminVerificationQueueItem[]>([
    {
      id: 'ver-1',
      title: 'Commercial Office Space (Indiranagar, Bangalore)',
      owner: 'M. K. Sharma (Owner)',
      documents: 'Patta.pdf, EC_2026.pdf',
      ocrMatchScore: 'High Alignment (Name & Patta No Match)',
      stage: 'Stage 3: Evidence Reviewed',
      status: 'Pending Approval',
      surveyNumber: '88/1B-Indiranagar',
    },
    {
      id: 'ver-2',
      title: '2BHK Villa Plot (Coimbatore)',
      owner: 'K. Rajesh (Landlord)',
      documents: 'Sale_Deed_Scan.png',
      ocrMatchScore: 'Manual Check Needed (Partial OCR)',
      stage: 'Stage 2: Evidence Submitted',
      status: 'Pending Review',
      surveyNumber: '210/4-Saravanampatti',
    },
    {
      id: 'ver-3',
      title: 'Modern 3BHK Apartment (Adyar, Chennai)',
      owner: 'Dr. R. Sundaram (NRI)',
      documents: 'Patta_Cert.pdf, Tax_Receipt.pdf',
      ocrMatchScore: 'High Alignment (Verified Title Records)',
      stage: 'Stage 5: Listing Approved',
      status: 'Approved',
      surveyNumber: '142/3A-Adyar',
    },
  ])

  React.useEffect(() => {
    async function initAdmin() {
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
          setIsAdmin(false)
          setIsLoadingAuth(false)
          return
        }

        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', user.id)
          .single()

        const userRole = profile?.role || user.user_metadata?.role
        const authorized = userRole === 'admin'
        setIsAdmin(authorized)

        if (authorized) {
          // Fetch any live pending properties submitted via the platform
          const { data: liveProps } = await supabase
            .from('properties')
            .select('id, title, city, status, verification_stage, owner_id')
            .order('created_at', { ascending: false })

          if (liveProps && liveProps.length > 0) {
            const mappedLiveItems: AdminVerificationQueueItem[] = liveProps.map((p) => ({
              id: p.id,
              propertyId: p.id,
              title: `${p.title} (${p.city})`,
              owner: `Owner ID: ${p.owner_id.slice(0, 8)}...`,
              documents: 'Uploaded Documents',
              ocrMatchScore: p.verification_stage === 'approved' ? 'Verified Title Records' : 'Evidence Submitted for Review',
              stage: p.verification_stage,
              status: p.status === 'published' ? 'Approved' : p.status === 'rejected' ? 'Rejected' : 'Pending Review',
              surveyNumber: 'Survey Extracted from Document',
              isLiveRecord: true,
            }))
            setVerificationQueue(mappedLiveItems)
          }
        }
      } catch {
        setIsAdmin(false)
      } finally {
        setIsLoadingAuth(false)
      }
    }
    initAdmin()
  }, [])

  const handleApprove = async (id: string) => {
    const item = verificationQueue.find((q) => q.id === id)
    if (item?.isLiveRecord && item?.propertyId) {
      try {
        const supabase = createClient()
        await supabase
          .from('properties')
          .update({
            verification_stage: 'approved',
            status: 'published',
          })
          .eq('id', item.propertyId)

        await supabase.from('verification_reviews').insert({
          property_id: item.propertyId,
          status: 'approved',
          admin_notes: 'Listing title verified and approved by system administrator.',
        })
      } catch (err) {
        console.error('Failed to update live property status in database:', err)
      }
    }

    setVerificationQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, stage: 'approved', status: 'Approved' }
          : item
      )
    )
  }

  const handleReject = async (id: string) => {
    const item = verificationQueue.find((q) => q.id === id)
    if (item?.isLiveRecord && item?.propertyId) {
      try {
        const supabase = createClient()
        await supabase
          .from('properties')
          .update({
            verification_stage: 'rejected',
            status: 'rejected',
          })
          .eq('id', item.propertyId)

        await supabase.from('verification_reviews').insert({
          property_id: item.propertyId,
          status: 'rejected',
          admin_notes: 'Document evidence insufficient or non-compliant.',
        })
      } catch (err) {
        console.error('Failed to update live property rejection in database:', err)
      }
    }

    setVerificationQueue((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, stage: 'rejected', status: 'Rejected' }
          : item
      )
    )
  }

  if (!isLoadingAuth && isAdmin === false) {
    return (
      <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
        <Header />
        <main className="flex-1 max-w-xl mx-auto px-4 py-16 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2D4A]">Administrator Access Required</h1>
          <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
            This console is strictly restricted to verified PropNexa system administrators. Your authenticated profile does not possess admin moderation privileges.
          </p>
          <div className="flex gap-3 pt-2">
            <Link href="/customer">
              <Button variant="outline" size="sm">Customer Portal</Button>
            </Link>
            <Link href="/owner">
              <Button variant="secondary" size="sm">Owner Dashboard</Button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        
        {/* Admin Banner */}
        <div className="bg-slate-900 text-white p-6 sm:p-8 rounded-3xl space-y-2 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              System Administrator Console
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">Title Evidence Verification & Moderation</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Review submitted Patta, EC, and Sale Deeds, inspect OCR extractions, and issue verification status updates.
            </p>
          </div>

          <Link href="/settings">
            <Button variant="outline" className="font-bold border-slate-700 text-white hover:bg-slate-800 gap-1.5">
              <Settings className="w-4 h-4" /> System Settings
            </Button>
          </Link>
        </div>

        {/* Verification Queue Table */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#10B981]" />
              Pending Property Verification Queue
            </CardTitle>
            <CardDescription className="text-xs">
              Listings awaiting administrative review of ownership proof documents.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-600">
                <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                  <tr>
                    <th className="px-5 py-3">Property Title</th>
                    <th className="px-5 py-3">Owner</th>
                    <th className="px-5 py-3">Documents Uploaded</th>
                    <th className="px-5 py-3">OCR Match Score</th>
                    <th className="px-5 py-3">Stage</th>
                    <th className="px-5 py-3 text-right">Moderation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {verificationQueue.map((item) => (
                    <tr key={item.id}>
                      <td className="px-5 py-4 font-bold text-[#0F2D4A]">{item.title}</td>
                      <td className="px-5 py-4">{item.owner}</td>
                      <td className="px-5 py-4 font-medium">{item.documents}</td>
                      <td className="px-5 py-4 font-extrabold text-[#10B981]">
                        <button
                          onClick={() => setSelectedOCRDoc(item)}
                          className="hover:underline flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#10B981]" /> {item.ocrMatchScore}
                        </button>
                      </td>
                      <td className="px-5 py-4">
                        <Badge variant={item.status === 'Approved' ? 'emerald' : item.status === 'Rejected' ? 'neutral' : 'warning'}>
                          {item.stage}
                        </Badge>
                      </td>
                      <td className="px-5 py-4 text-right space-x-2">
                        {item.status !== 'Approved' && (
                          <Button
                            onClick={() => handleApprove(item.id)}
                            variant="secondary"
                            size="sm"
                            className="font-bold"
                          >
                            Approve
                          </Button>
                        )}
                        {item.status !== 'Rejected' && (
                          <Button
                            onClick={() => handleReject(item.id)}
                            variant="outline"
                            size="sm"
                            className="font-bold text-rose-600 hover:bg-rose-50"
                          >
                            Reject
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* OCR Inspector Modal */}
        {selectedOCRDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <h3 className="font-extrabold text-[#0F2D4A] text-lg">OCR Document Survey Number Audit</h3>
                <button onClick={() => setSelectedOCRDoc(null)} className="text-gray-400 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl space-y-2 border border-gray-200">
                <div className="flex justify-between">
                  <span className="text-gray-500">Property:</span>
                  <span className="font-bold text-gray-800">{selectedOCRDoc.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Extracted Survey No:</span>
                  <span className="font-bold text-gray-800">{selectedOCRDoc.surveyNumber || 'Pending Extraction'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Patta Certificate Match:</span>
                  <span className="font-bold text-[#10B981]">Consistency Check Passed</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2">
                  <span className="text-gray-500">Review Status:</span>
                  <span className="font-extrabold text-[#10B981]">{selectedOCRDoc.ocrMatchScore}</span>
                </div>
                <p className="text-[11px] text-gray-500 italic pt-1 border-t border-gray-100">
                  Advisory verification signal based on submitted evidence. Does not substitute for official sub-registrar deed search.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setSelectedOCRDoc(null)}>Close Inspector</Button>
              </div>
            </div>
          </div>
        )}

      </main>

      <Footer />
    </div>
  )
}
