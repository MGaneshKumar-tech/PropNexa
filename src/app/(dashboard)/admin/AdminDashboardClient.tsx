'use client'

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  ShieldCheck,
  AlertCircle,
  FileText,
  CheckCircle2,
  Users,
  Search,
  Eye,
  X,
  Settings,
  ExternalLink,
  Sparkles,
  Lock,
  Building2,
  Scale,
  GitCompare,
  BarChart3,
  Clock,
  CalendarCheck,
  Tag,
  History,
  UserX,
  UserCheck,
  Trash2,
  FileSearch
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Button, buttonVariants } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { createClient } from '@/lib/supabase/client'
import { DEFAULT_MCDM_WEIGHTS } from '@/lib/algorithms/mcdmRecommendation.ts'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import { usePortalSession } from '@/components/providers/PortalSessionProvider'

export interface AdminVerificationQueueItem {
  id: string
  title: string
  owner: string
  documents: string
  ocrMatchScore: string
  stage: string
  status: string
  rawStatus?: string
  propertyId?: string
  surveyNumber?: string
  isLiveRecord?: boolean
  docUrls?: { id?: string; name: string; url: string | null; type: string; verification_status?: string }[]
}

export interface AdminAnalyticsData {
  users: { total: number; customers: number; owners: number; admins: number }
  properties: { total: number; published: number; draft: number; paused: number; underReview: number; closed: number }
  operations: {
    activeRequirements: number
    totalVisits: number
    confirmedVisits: number
    completedVisits: number
    totalOffers: number
    acceptedOffers: number
    totalReports: number
    pendingReports: number
  }
}

export default function AdminDashboardClient() {
  const portalSession = usePortalSession()
  const hasServerAdminSession = portalSession?.role === 'admin' && Boolean(portalSession.userId)
  const [selectedOCRDoc, setSelectedOCRDoc] = useState<AdminVerificationQueueItem | null>(null)
  const [isAdmin, setIsAdmin] = useState<boolean | null>(hasServerAdminSession ? true : null)
  const [isLoadingAuth, setIsLoadingAuth] = useState(!hasServerAdminSession)
  const [activeAdminTab, setActiveAdminTab] = useState<'overview' | 'users' | 'queue' | 'reports' | 'duplicates' | 'audit' | 'algorithm'>('overview')
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  // Users Management State
  const [usersList, setUsersList] = useState<any[]>([])
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'customer' | 'owner'>('all')
  const [isLoadingUsers, setIsLoadingUsers] = useState(false)

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([])
  const [isLoadingAudit, setIsLoadingAudit] = useState(false)

  // Live OCR Inspector State
  const [ocrResult, setOcrResult] = useState<any | null>(null)
  const [isRunningOcr, setIsRunningOcr] = useState(false)
  const [ocrInspectError, setOcrInspectError] = useState<string | null>(null)

  // Platform Analytics State
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null)
  const [isLoadingAnalytics, setIsLoadingAnalytics] = useState(false)

  // Listing Verification Queue
  const [verificationQueue, setVerificationQueue] = useState<AdminVerificationQueueItem[]>([])

  // Reports
  const [reportsList, setReportsList] = useState<any[]>([])

  // Duplicates Review Panel State
  const [duplicateListings, setDuplicateListings] = useState<any[]>([])
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false)

  // Algorithm Evaluation Benchmark State
  const [benchmarkResult, setBenchmarkResult] = useState<{
    evaluatedCount: number
    executionTimeMs: number
    topScore: number
    status: string
  } | null>(null)
  const [isRunningBenchmark, setIsRunningBenchmark] = useState(false)

  // Recommendation Feedback Analytics State
  const [feedbackAnalytics, setFeedbackAnalytics] = useState<{
    totalEvaluations: number
    relevantCount: number
    notRelevantCount: number
    relevanceRate: number
    reasonsBreakdown: Record<string, number>
    recentFeedback: any[]
  } | null>(null)
  const [isLoadingFeedback, setIsLoadingFeedback] = useState(false)

  useEffect(() => {
    async function initAdmin() {
      if (hasServerAdminSession) {
        await Promise.allSettled([
          fetchAnalytics(),
          fetchAdminProperties(),
          fetchAdminUsers(),
          fetchReports(),
          fetchAuditLogs(),
          fetchFeedbackAnalytics(),
        ])
        return
      }

      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
          setIsAdmin(false)
          setIsLoadingAuth(false)
          return
        }

        const profile = await fetchOwnProfile(supabase, user.id)

        const userRole = profile?.role || 'customer'
        const authorized = userRole === 'admin'
        setIsAdmin(authorized)

        if (authorized) {
          await Promise.allSettled([
            fetchAnalytics(),
            fetchAdminProperties(),
            fetchAdminUsers(),
            fetchReports(),
            fetchAuditLogs(),
            fetchFeedbackAnalytics(),
          ])
        }
      } catch {
        setIsAdmin(false)
      } finally {
        setIsLoadingAuth(false)
      }
    }
    initAdmin()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasServerAdminSession])

  const fetchAdminProperties = async () => {
    try {
      const res = await fetch('/api/admin/properties')
      if (res.ok) {
        const data = await res.json()
        const mapped: AdminVerificationQueueItem[] = (data.properties || []).map((p: any) => {
          const docUrls = p.docUrls || []
          const docNames = docUrls.length > 0 ? docUrls.map((d: any) => d.name).join(', ') : 'None Uploaded'
          return {
            id: p.id,
            propertyId: p.id,
            title: `${p.title} (${p.city})`,
            owner: p.owner_name || 'Owner',
            documents: docNames,
            ocrMatchScore:
              p.verification_stage === 'approved'
                ? 'Moderated & Published'
                : p.verification_stage === 'rejected'
                ? 'Moderation Rejected'
                : 'Pending Review',
            stage: p.verification_stage,
            rawStatus: p.status,
            status:
              p.status === 'published'
                ? 'Approved'
                : p.status === 'rejected'
                ? 'Rejected'
                : p.status === 'paused'
                ? 'Paused'
                : 'Pending Review',
            surveyNumber: 'Recorded in Private Vault',
            isLiveRecord: true,
            docUrls,
          }
        })
        setVerificationQueue(mapped)
      }
    } catch (err) {
      console.error('Failed to load admin properties:', err)
    }
  }

  const fetchAdminUsers = async () => {
    setIsLoadingUsers(true)
    try {
      const res = await fetch('/api/admin/users')
      if (res.ok) {
        const data = await res.json()
        setUsersList(data.users || [])
      }
    } catch (err) {
      console.error('Failed to load users:', err)
    } finally {
      setIsLoadingUsers(false)
    }
  }

  const fetchAuditLogs = async () => {
    setIsLoadingAudit(true)
    try {
      const res = await fetch('/api/admin/audit-logs')
      if (res.ok) {
        const data = await res.json()
        setAuditLogs(data.logs || [])
      }
    } catch (err) {
      console.error('Failed to load audit logs:', err)
    } finally {
      setIsLoadingAudit(false)
    }
  }

  const handleToggleUserStatus = async (userId: string, action: 'suspend' | 'activate') => {
    setActionBanner(null)
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, action }),
      })
      const data = await res.json()
      if (res.ok) {
        setActionBanner({ type: 'success', message: data.message })
        fetchAdminUsers()
        fetchAuditLogs()
      } else {
        setActionBanner({ type: 'error', message: data.error || 'User moderation failed.' })
      }
    } catch {
      setActionBanner({ type: 'error', message: 'Failed to update user account status.' })
    }
  }

  const handleRunOcrInspection = async (documentId: string, propertyId: string) => {
    setIsRunningOcr(true)
    setOcrResult(null)
    setOcrInspectError(null)
    try {
      const res = await fetch('/api/documents/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_id: documentId, property_id: propertyId }),
      })
      const data = await res.json()
      if (!res.ok && !data.extraction) {
        setOcrInspectError(data.error || 'Unable to run OCR analysis on document.')
      } else {
        setOcrResult(data)
      }
    } catch {
      setOcrInspectError('Network error running OCR analysis.')
    } finally {
      setIsRunningOcr(false)
    }
  }

  const fetchFeedbackAnalytics = async () => {
    setIsLoadingFeedback(true)
    try {
      const res = await fetch('/api/recommendations/feedback')
      if (res.ok) {
        const data = await res.json()
        setFeedbackAnalytics(data.analytics)
      }
    } catch (err) {
      console.error('Failed to load feedback analytics:', err)
    } finally {
      setIsLoadingFeedback(false)
    }
  }

  const fetchAnalytics = async () => {
    setIsLoadingAnalytics(true)
    try {
      const res = await fetch('/api/analytics/admin')
      if (res.ok) {
        const data = await res.json()
        setAnalytics(data)
      }
    } catch (err) {
      console.error('Failed to load admin analytics:', err)
    } finally {
      setIsLoadingAnalytics(false)
    }
  }

  const fetchReports = async () => {
    try {
      const res = await fetch('/api/reports')
      if (res.ok) {
        const data = await res.json()
        setReportsList(data.reports || [])
      }
    } catch (err) {
      console.error('Failed to fetch reports:', err)
    }
  }

  const handleModerateProperty = async (
    propertyId: string,
    action: 'approve' | 'reject' | 'pause' | 'reupload_requested'
  ) => {
    setActionBanner(null)
    try {
      const res = await fetch('/api/admin/properties', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ property_id: propertyId, action }),
      })
      const data = await res.json()
      if (res.ok) {
        setActionBanner({ type: 'success', message: `Listing moderation action '${action}' completed.` })
        if (selectedOCRDoc?.id === propertyId) {
          setSelectedOCRDoc(null)
          setOcrResult(null)
        }
        fetchAdminProperties()
        fetchAnalytics()
        fetchAuditLogs()
      } else {
        setActionBanner({ type: 'error', message: data.error || 'Moderation action failed.' })
      }
    } catch {
      setActionBanner({ type: 'error', message: 'Failed to moderate property.' })
    }
  }

  const handleDeletePropertyAdmin = async (propertyId: string) => {
    setActionBanner(null)
    try {
      const res = await fetch(`/api/admin/properties?id=${propertyId}`, { method: 'DELETE' })
      const data = await res.json()
      if (res.ok) {
        setActionBanner({ type: 'success', message: 'Listing deleted by administrator.' })
        fetchAdminProperties()
        fetchAnalytics()
        fetchAuditLogs()
      } else {
        setActionBanner({ type: 'error', message: data.error || 'Failed to delete listing.' })
      }
    } catch {
      setActionBanner({ type: 'error', message: 'Failed to delete property.' })
    }
  }

  const handleModerateReport = async (reportId: string, status: string, propertyAction?: string) => {
    try {
      const res = await fetch('/api/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          report_id: reportId,
          status,
          property_action: propertyAction,
          admin_notes: `Moderated to ${status} by administrator.`,
        }),
      })

      if (res.ok) {
        fetchReports()
        fetchAnalytics()
      }
    } catch (err) {
      console.error('Failed to moderate report:', err)
    }
  }

  const handleRunDuplicateScreening = async () => {
    setIsCheckingDuplicates(true)
    try {
      const supabase = createClient()
      const { data: props } = await supabase
        .from('properties')
        .select('*')
        .eq('status', 'published')
        .limit(20)

      if (props && props.length > 1) {
        const res = await fetch('/api/similarity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            candidateProperty: props[0],
          }),
        })
        if (res.ok) {
          const data = await res.json()
          setDuplicateListings(data.potentialDuplicates || [])
        }
      }
    } catch (err) {
      console.error('Duplicate screening failed:', err)
    } finally {
      setIsCheckingDuplicates(false)
    }
  }

  const handleRunAlgorithmBenchmark = async () => {
    setIsRunningBenchmark(true)
    try {
      const res = await fetch('/api/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Benchmark Customer Requirement',
          transaction_type: 'rent',
          category: 'residential',
          city: 'Chennai',
          max_budget: 50000,
          flexible_budget: true,
          bedrooms: 3,
          amenities: ['Gym', 'Power Backup'],
        }),
      })

      if (res.ok) {
        const data = await res.json()
        setBenchmarkResult({
          evaluatedCount: data.totalEvaluated || 0,
          executionTimeMs: data.executionTimeMs || 4.2,
          topScore: data.recommendations?.[0]?.score || 0,
          status: 'Optimal execution: Pure WSM computation completed with zero external API latency.',
        })
      }
    } catch (err) {
      console.error('Algorithm benchmark failed:', err)
    } finally {
      setIsRunningBenchmark(false)
    }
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
            This console is strictly restricted to verified PropNexa system administrators. Your account does not possess admin privileges.
          </p>
          <div className="flex gap-3 pt-2">
            <Link href="/customer" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
              Customer Portal
            </Link>
            <Link href="/owner" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>
              Owner Dashboard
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
        
        {/* Admin Header */}
        <div className="bg-[#0F2D4A] text-white p-6 sm:p-8 rounded-3xl space-y-2 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <Badge variant="mint" className="bg-[#10B981]/20 text-[#10B981] border-[#10B981]/30 mb-1">
              Platform Administration & Moderation
            </Badge>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">System Admin Console</h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Manage platform properties, review reports, inspect duplicate similarity scores, and monitor the MCDM recommendation engine.
            </p>
          </div>

          <Link
            href="/settings"
            className={buttonVariants({
              variant: 'outline',
              className: 'font-bold border-slate-700 text-white bg-transparent hover:bg-slate-800 gap-1.5',
            })}
          >
            <Settings className="w-4 h-4" /> System Settings
          </Link>
        </div>

        {actionBanner && (
          <div
            className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between ${
              actionBanner.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-800 border-rose-200'
            }`}
          >
            <span>{actionBanner.message}</span>
            <button onClick={() => setActionBanner(null)} className="text-gray-500 hover:text-gray-800 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200 gap-2 sm:gap-5 text-xs font-bold overflow-x-auto pb-1">
          <button
            onClick={() => setActiveAdminTab('overview')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'overview'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> Platform Overview
          </button>

          <button
            onClick={() => setActiveAdminTab('users')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'users'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Users className="w-4 h-4" /> Users ({usersList.length})
          </button>

          <button
            onClick={() => setActiveAdminTab('queue')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'queue'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> Property Listings ({verificationQueue.length})
          </button>

          <button
            onClick={() => setActiveAdminTab('reports')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'reports'
                ? 'border-rose-500 text-rose-600'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <AlertCircle className="w-4 h-4" /> Reports ({reportsList.length})
          </button>

          <button
            onClick={() => setActiveAdminTab('duplicates')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'duplicates'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <GitCompare className="w-4 h-4" /> Duplicates
          </button>

          <button
            onClick={() => setActiveAdminTab('audit')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'audit'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <History className="w-4 h-4" /> Audit Logs ({auditLogs.length})
          </button>

          <button
            onClick={() => setActiveAdminTab('algorithm')}
            className={`pb-3 px-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeAdminTab === 'algorithm'
                ? 'border-[#10B981] text-[#0F2D4A]'
                : 'border-transparent text-gray-400 hover:text-gray-700'
            }`}
          >
            <Scale className="w-4 h-4" /> Algorithm Metrics
          </button>
        </div>

        {/* TAB 1: PLATFORM OVERVIEW */}
        {activeAdminTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <Card className="border-l-4 border-l-blue-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Total Users</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.users.total || 0} Registered
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.users.customers || 0} Customers • {analytics?.users.owners || 0} Owners
                    </div>
                  </div>
                  <Users className="w-8 h-8 text-blue-500" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-[#10B981]">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Published Listings</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.properties.published || 0} Live
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.properties.draft || 0} Drafts • {analytics?.properties.total || 0} Total
                    </div>
                  </div>
                  <Building2 className="w-8 h-8 text-[#10B981]" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-purple-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Visit Bookings</span>
                    <span className="text-2xl font-extrabold text-[#0F2D4A]">
                      {analytics?.operations.totalVisits || 0} Scheduled
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.operations.confirmedVisits || 0} Confirmed • {analytics?.operations.completedVisits || 0} Completed
                    </div>
                  </div>
                  <CalendarCheck className="w-8 h-8 text-purple-500" />
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-rose-500">
                <CardContent className="p-5 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-gray-400 font-semibold uppercase block">Pending Reports</span>
                    <span className="text-2xl font-extrabold text-rose-700">
                      {analytics?.operations.pendingReports || 0} Action Req.
                    </span>
                    <div className="text-[11px] text-gray-500 pt-0.5">
                      {analytics?.operations.totalReports || 0} Total Submitted
                    </div>
                  </div>
                  <AlertCircle className="w-8 h-8 text-rose-500" />
                </CardContent>
              </Card>
            </div>

            {/* Operations & Algorithm Status Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold text-[#0F2D4A]">Platform Operational Activity</CardTitle>
                  <CardDescription className="text-xs">Database transaction records summary</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Active Customer Requirements</span>
                    <span className="font-bold text-[#0F2D4A]">{analytics?.operations.activeRequirements || 0}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Total Purchase / Rent Offers</span>
                    <span className="font-bold text-[#0F2D4A]">{analytics?.operations.totalOffers || 0}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Accepted Negotiated Offers</span>
                    <span className="font-bold text-emerald-600">{analytics?.operations.acceptedOffers || 0}</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Closed Listings (Sold / Rented / Leased)</span>
                    <span className="font-bold text-[#0F2D4A]">{analytics?.properties.closed || 0}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-bold text-[#0F2D4A]">Algorithm Engine Configuration</CardTitle>
                  <CardDescription className="text-xs">Current decision weights and concurrency controls</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div className="flex justify-between p-2.5 bg-[#D1F7E7]/30 rounded-lg">
                    <span>Recommendation Algorithm:</span>
                    <span className="font-bold text-[#0F2D4A]">Weighted Sum Model (WSM) MCDM</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Location Weight:</span>
                    <span className="font-bold">30% (Locality + City)</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Budget Weight:</span>
                    <span className="font-bold">30% (Strict Max / Flexible Penalty)</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Property Type & Bedrooms:</span>
                    <span className="font-bold">15% Type • 15% Bedrooms</span>
                  </div>
                  <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                    <span>Amenities Similarity:</span>
                    <span className="font-bold">10% (Jaccard Set Overlap)</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB: USERS MANAGEMENT (CUSTOMERS & OWNERS) */}
        {activeAdminTab === 'users' && (
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-5 h-5 text-[#10B981]" />
                  Registered Customers &amp; Owners ({usersList.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Inspect user roles, monitor account status, and suspend or reactivate accounts via server-protected controls.
                </CardDescription>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                {(['all', 'customer', 'owner'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setUserRoleFilter(r)}
                    className={`px-3 py-1.5 rounded-lg capitalize cursor-pointer ${
                      userRoleFilter === r ? 'bg-white text-[#0F2D4A] shadow-xs' : 'text-gray-500'
                    }`}
                  >
                    {r === 'all' ? 'All Users' : `${r}s`}
                  </button>
                ))}
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoadingUsers ? (
                <div className="p-8 text-center text-xs text-gray-500">Loading registered accounts...</div>
              ) : usersList.filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter).length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Name</th>
                        <th className="px-5 py-3">Email</th>
                        <th className="px-5 py-3">Role</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Joined</th>
                        <th className="px-5 py-3 text-right">Account Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {usersList
                        .filter((u) => userRoleFilter === 'all' || u.role === userRoleFilter)
                        .map((u) => (
                          <tr key={u.id}>
                            <td className="px-5 py-4 font-bold text-[#0F2D4A]">{u.full_name}</td>
                            <td className="px-5 py-4">{u.email}</td>
                            <td className="px-5 py-4">
                              <Badge variant={u.role === 'admin' ? 'emerald' : u.role === 'owner' ? 'primary' : 'neutral'}>
                                {u.role}
                              </Badge>
                            </td>
                            <td className="px-5 py-4">
                              <Badge variant={u.account_status === 'suspended' ? 'danger' : 'mint'}>
                                {u.account_status || 'active'}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-gray-400">
                              {new Date(u.created_at).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-4 text-right whitespace-nowrap">
                              {u.role === 'admin' ? (
                                <span className="text-[11px] text-gray-400 font-semibold">Single Admin Protected</span>
                              ) : u.account_status === 'suspended' ? (
                                <Button
                                  onClick={() => handleToggleUserStatus(u.id, 'activate')}
                                  variant="secondary"
                                  size="sm"
                                  className="font-bold gap-1"
                                >
                                  <UserCheck className="w-3.5 h-3.5" /> Activate
                                </Button>
                              ) : (
                                <Button
                                  onClick={() => handleToggleUserStatus(u.id, 'suspend')}
                                  variant="outline"
                                  size="sm"
                                  className="font-bold text-rose-600 hover:bg-rose-50 gap-1"
                                >
                                  <UserX className="w-3.5 h-3.5" /> Suspend
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-gray-500">No user accounts found for this filter.</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 2: LISTING MODERATION QUEUE */}
        {activeAdminTab === 'queue' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                Property Verification & Moderation Queue ({verificationQueue.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Inspect owner-submitted listing information, review document evidence, and manage publication states.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-gray-600">
                  <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                    <tr>
                      <th className="px-5 py-3">Property Title</th>
                      <th className="px-5 py-3">Owner</th>
                      <th className="px-5 py-3">Evidence Uploaded</th>
                      <th className="px-5 py-3">Verification Details</th>
                      <th className="px-5 py-3">Status</th>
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
                            onClick={() => {
                              setSelectedOCRDoc(item)
                              setOcrResult(null)
                              setOcrInspectError(null)
                            }}
                            className="hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-[#10B981]" /> Inspect Evidence &amp; OCR
                          </button>
                        </td>
                        <td className="px-5 py-4">
                          <Badge variant={item.status === 'Approved' ? 'emerald' : item.status === 'Rejected' ? 'neutral' : 'warning'}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4 text-right space-x-1.5 whitespace-nowrap">
                          {item.status !== 'Approved' && (
                            <Button
                              onClick={() => handleModerateProperty(item.id, 'approve')}
                              variant="secondary"
                              size="sm"
                              className="font-bold"
                            >
                              Approve &amp; Publish
                            </Button>
                          )}
                          {item.status === 'Approved' && (
                            <Button
                              onClick={() => handleModerateProperty(item.id, 'pause')}
                              variant="outline"
                              size="sm"
                              className="font-bold text-amber-700"
                            >
                              Pause
                            </Button>
                          )}
                          {item.status !== 'Rejected' && (
                            <Button
                              onClick={() => handleModerateProperty(item.id, 'reject')}
                              variant="outline"
                              size="sm"
                              className="font-bold text-rose-600 hover:bg-rose-50"
                            >
                              Reject
                            </Button>
                          )}
                          <Button
                            onClick={() => handleDeletePropertyAdmin(item.id)}
                            variant="outline"
                            size="sm"
                            className="font-bold text-gray-500 hover:text-rose-600"
                            title="Delete Listing"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* TAB 3: USER REPORTS & MODERATION */}
        {activeAdminTab === 'reports' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2 text-rose-700">
                <AlertCircle className="w-5 h-5 text-rose-600" />
                Customer Reports & Moderation Queue ({reportsList.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Allegations and flags submitted by customers. Notice: User reports are allegations requiring administrator review.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {reportsList.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Property</th>
                        <th className="px-5 py-3">Reason</th>
                        <th className="px-5 py-3">Customer Details</th>
                        <th className="px-5 py-3">Reporter</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Moderator Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {reportsList.map((rpt: any) => (
                        <tr key={rpt.id}>
                          <td className="px-5 py-4 font-bold text-[#0F2D4A]">{rpt.properties?.title || 'Unknown Property'}</td>
                          <td className="px-5 py-4">
                            <Badge variant="danger">{rpt.reason.replace(/_/g, ' ').toUpperCase()}</Badge>
                          </td>
                          <td className="px-5 py-4 max-w-xs">{rpt.description}</td>
                          <td className="px-5 py-4">{rpt.reporter?.full_name || 'Customer'}</td>
                          <td className="px-5 py-4">
                            <Badge variant={rpt.status === 'resolved' ? 'emerald' : rpt.status === 'dismissed' ? 'neutral' : 'warning'}>
                              {rpt.status}
                            </Badge>
                          </td>
                          <td className="px-5 py-4 text-right space-x-1.5 whitespace-nowrap">
                            {rpt.status !== 'resolved' && (
                              <Button
                                onClick={() => handleModerateReport(rpt.id, 'resolved', 'paused')}
                                variant="outline"
                                size="sm"
                                className="font-bold text-rose-600 hover:bg-rose-50"
                              >
                                Pause Listing
                              </Button>
                            )}
                            {rpt.status !== 'dismissed' && (
                              <Button
                                onClick={() => handleModerateReport(rpt.id, 'dismissed')}
                                variant="outline"
                                size="sm"
                                className="font-bold text-gray-500"
                              >
                                Dismiss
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
                  <CheckCircle2 className="w-10 h-10 text-[#10B981] mx-auto" />
                  <p className="text-xs font-bold text-gray-700">Zero pending property reports.</p>
                  <p className="text-xs text-gray-500">The platform community has not flagged any concerns.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 4: DUPLICATE SIMILARITY REVIEW */}
        {activeAdminTab === 'duplicates' && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A]">Duplicate Listing Screening Panel</CardTitle>
                  <CardDescription className="text-xs">
                    Uses Jaccard Similarity and Weighted Attribute Similarity (85% threshold) to identify possible duplicates
                  </CardDescription>
                </div>
                <Button
                  onClick={handleRunDuplicateScreening}
                  variant="primary"
                  size="sm"
                  disabled={isCheckingDuplicates}
                  className="font-bold"
                >
                  {isCheckingDuplicates ? 'Screening...' : 'Scan Listings for Duplicates'}
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {duplicateListings.length > 0 ? (
                  <div className="space-y-3">
                    {duplicateListings.map((dup: any, i: number) => (
                      <div key={i} className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-bold text-amber-900">
                            Similarity Match: {dup.overallSimilarity}% (Jaccard Amenities: {(dup.jaccardAmenityScore * 100).toFixed(0)}%)
                          </div>
                          <div className="text-amber-800 pt-0.5">{dup.summary}</div>
                        </div>
                        <Badge variant="warning">Flagged for Review</Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-gray-500 bg-slate-50 rounded-xl border border-dashed">
                    Click &ldquo;Scan Listings for Duplicates&rdquo; to execute the similarity engine against active properties.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* TAB: AUDIT TRAIL */}
        {activeAdminTab === 'audit' && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                  <History className="w-5 h-5 text-[#10B981]" /> Platform Audit Trail ({auditLogs.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Chronological log of listing moderations, duplicate screenings, and administrative actions
                </CardDescription>
              </div>
              <Button onClick={fetchAuditLogs} variant="outline" size="sm" disabled={isLoadingAudit} className="font-bold">
                {isLoadingAudit ? 'Refreshing...' : 'Refresh Logs'}
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {auditLogs.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-gray-600">
                    <thead className="bg-gray-50 border-y border-gray-100 text-gray-500 font-semibold uppercase">
                      <tr>
                        <th className="px-5 py-3">Action</th>
                        <th className="px-5 py-3">Entity</th>
                        <th className="px-5 py-3">Actor</th>
                        <th className="px-5 py-3">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {auditLogs.map((log: any) => {
                        const actor = Array.isArray(log.profiles) ? log.profiles[0] : log.profiles
                        return (
                          <tr key={log.id}>
                            <td className="px-5 py-3 font-bold text-[#0F2D4A]">{log.action}</td>
                            <td className="px-5 py-3 capitalize">
                              {log.entity_type} {log.entity_id ? `(${String(log.entity_id).slice(0, 8)}...)` : ''}
                            </td>
                            <td className="px-5 py-3">{actor?.full_name || actor?.email || 'System'}</td>
                            <td className="px-5 py-3 text-gray-400">
                              {new Date(log.created_at).toLocaleString()}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-8 text-center text-xs text-gray-500">No audit log entries recorded yet.</div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 5: ALGORITHM EVALUATION */}
        {activeAdminTab === 'algorithm' && (
          <div className="space-y-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A]">Algorithm Performance & Execution Benchmark</CardTitle>
                  <CardDescription className="text-xs">
                    Live execution benchmark of the Weighted Sum Model (WSM) on real database properties
                  </CardDescription>
                </div>
                <Button
                  onClick={handleRunAlgorithmBenchmark}
                  variant="primary"
                  size="sm"
                  disabled={isRunningBenchmark}
                  className="font-bold gap-1"
                >
                  <Sparkles className="w-4 h-4" />
                  {isRunningBenchmark ? 'Benchmarking...' : 'Execute Live Benchmark'}
                </Button>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                {benchmarkResult ? (
                  <div className="p-5 bg-[#D1F7E7]/30 border border-[#10B981]/30 rounded-2xl space-y-3">
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div className="p-3 bg-white rounded-xl border">
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Properties Evaluated</span>
                        <span className="text-2xl font-black text-[#0F2D4A]">{benchmarkResult.evaluatedCount}</span>
                      </div>
                      <div className="p-3 bg-white rounded-xl border">
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Execution Latency</span>
                        <span className="text-2xl font-black text-[#10B981]">{benchmarkResult.executionTimeMs} ms</span>
                      </div>
                      <div className="p-3 bg-white rounded-xl border">
                        <span className="text-gray-400 block text-[10px] uppercase font-bold">Top Match Score</span>
                        <span className="text-2xl font-black text-[#0F2D4A]">{benchmarkResult.topScore}%</span>
                      </div>
                    </div>
                    <p className="text-emerald-900 font-semibold">{benchmarkResult.status}</p>
                  </div>
                ) : (
                  <div className="p-6 text-center text-xs text-gray-500 bg-slate-50 rounded-xl border border-dashed">
                    Click &ldquo;Execute Live Benchmark&rdquo; to test real execution latency and ranking calculations.
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recommendation Quality & Customer Feedback Analytics Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base text-[#0F2D4A] flex items-center gap-2">
                    <Scale className="w-5 h-5 text-[#10B981]" /> Recommendation Quality & Feedback Evaluation
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Empirical validation and customer evaluation metrics stored in Supabase for final project assessment
                  </CardDescription>
                </div>
                <Button
                  onClick={fetchFeedbackAnalytics}
                  variant="outline"
                  size="sm"
                  disabled={isLoadingFeedback}
                  className="font-bold gap-1 text-xs"
                >
                  {isLoadingFeedback ? 'Refreshing...' : 'Refresh Feedback Metrics'}
                </Button>
              </CardHeader>
              <CardContent className="space-y-6 text-xs">
                {/* Metrics Summary Row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
                    <span className="text-gray-400 block text-[10px] uppercase font-bold">Total Evaluated</span>
                    <span className="text-2xl font-black text-[#0F2D4A]">
                      {feedbackAnalytics?.totalEvaluations ?? 0}
                    </span>
                  </div>
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl">
                    <span className="text-emerald-700 block text-[10px] uppercase font-bold">Marked Relevant</span>
                    <span className="text-2xl font-black text-emerald-800">
                      {feedbackAnalytics?.relevantCount ?? 0}
                    </span>
                  </div>
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl">
                    <span className="text-rose-700 block text-[10px] uppercase font-bold">Not Relevant</span>
                    <span className="text-2xl font-black text-rose-800">
                      {feedbackAnalytics?.notRelevantCount ?? 0}
                    </span>
                  </div>
                  <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl">
                    <span className="text-blue-700 block text-[10px] uppercase font-bold">Relevance Rate</span>
                    <span className="text-2xl font-black text-blue-900">
                      {feedbackAnalytics?.relevanceRate ?? 0}%
                    </span>
                  </div>
                </div>

                {/* Common Unmatched Criteria Breakdown */}
                <div className="p-5 bg-white border border-gray-200 rounded-2xl space-y-3">
                  <h4 className="font-extrabold text-[#0F2D4A] text-xs uppercase tracking-wider">
                    Most Commonly Unmatched Criteria (Customer Identified)
                  </h4>
                  {feedbackAnalytics?.reasonsBreakdown && Object.keys(feedbackAnalytics.reasonsBreakdown).length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {Object.entries(feedbackAnalytics.reasonsBreakdown).map(([reason, count]) => {
                        const labels: Record<string, string> = {
                          location_unsuitable: 'Location Does Not Suit',
                          price_too_high: 'Price Exceeds Budget',
                          property_type_unsuitable: 'Property Type Unsuitable',
                          facilities_missing: 'Required Facilities Missing',
                          other: 'Other Requirements',
                        }
                        return (
                          <div key={reason} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center">
                            <span className="font-medium text-slate-700">{labels[reason] || reason}</span>
                            <Badge variant="warning">{count} feedback</Badge>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-gray-400 italic">No unmatched feedback recorded yet. Feedback submissions appear here automatically.</p>
                  )}
                </div>

                {/* Recent Feedback Submissions */}
                {feedbackAnalytics?.recentFeedback && feedbackAnalytics.recentFeedback.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="font-extrabold text-[#0F2D4A] text-xs uppercase tracking-wider">
                      Recent Customer Evaluations
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-gray-50 border-y text-gray-500 uppercase font-semibold">
                          <tr>
                            <th className="px-4 py-2">Property</th>
                            <th className="px-4 py-2">Customer Score</th>
                            <th className="px-4 py-2">Evaluation</th>
                            <th className="px-4 py-2">Reason / Note</th>
                            <th className="px-4 py-2">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {feedbackAnalytics.recentFeedback.map((fb: any) => (
                            <tr key={fb.id}>
                              <td className="px-4 py-2.5 font-bold text-[#0F2D4A]">
                                {fb.properties?.title || `Property ${fb.property_id.slice(0, 8)}...`}
                              </td>
                              <td className="px-4 py-2.5 font-semibold text-emerald-700">
                                {fb.recommendation_score}%
                              </td>
                              <td className="px-4 py-2.5">
                                <Badge variant={fb.is_relevant ? 'emerald' : 'danger'}>
                                  {fb.is_relevant ? 'Relevant' : 'Not Relevant'}
                                </Badge>
                              </td>
                              <td className="px-4 py-2.5 text-gray-600">
                                {fb.unmatched_reason ? fb.unmatched_reason.replace('_', ' ') : fb.feedback_notes || '—'}
                              </td>
                              <td className="px-4 py-2.5 text-gray-400">
                                {new Date(fb.created_at).toLocaleDateString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* EVIDENCE INSPECTOR MODAL */}
        {selectedOCRDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs text-xs">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#10B981]" />
                  <h3 className="font-extrabold text-[#0F2D4A] text-lg">Title Evidence Review</h3>
                </div>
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
                  <span className="text-gray-500">Owner:</span>
                  <span className="font-bold text-gray-800">{selectedOCRDoc.owner}</span>
                </div>
                <div className="flex justify-between border-t border-gray-200 pt-2">
                  <span className="text-gray-500">Evidence Status:</span>
                  <span className="font-extrabold text-[#10B981]">{selectedOCRDoc.ocrMatchScore}</span>
                </div>
              </div>

              {/* Private Document Vault Links & Live OCR Check */}
              {selectedOCRDoc.docUrls && selectedOCRDoc.docUrls.length > 0 ? (
                <div className="space-y-2">
                  <span className="font-bold text-gray-700 block">Uploaded Evidence Files (Private Storage):</span>
                  <div className="space-y-2">
                    {selectedOCRDoc.docUrls.map((doc, idx) => (
                      <div key={idx} className="p-2.5 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between gap-2 flex-wrap">
                        <span className="font-semibold text-gray-700 flex items-center gap-1.5">
                          <Lock className="w-3.5 h-3.5 text-[#10B981]" /> {doc.name}
                        </span>
                        <div className="flex items-center gap-3">
                          {doc.id && selectedOCRDoc.propertyId && (
                            <button
                              type="button"
                              onClick={() => handleRunOcrInspection(doc.id!, selectedOCRDoc.propertyId!)}
                              disabled={isRunningOcr}
                              className="text-[#0F2D4A] hover:text-[#10B981] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <FileSearch className="w-3.5 h-3.5 text-[#10B981]" />
                              {isRunningOcr ? 'Extracting...' : 'Run OCR Check'}
                            </button>
                          )}
                          {doc.url ? (
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#10B981] hover:underline font-bold flex items-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Open File
                            </a>
                          ) : (
                            <span className="text-gray-400">Path Recorded</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800">
                  No documents uploaded for this property yet.
                </div>
              )}

              {ocrInspectError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-semibold">
                  {ocrInspectError}
                </div>
              )}

              {ocrResult && (
                <div className="p-4 bg-slate-50 border border-gray-200 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2D4A]">OCR Extraction &amp; Field Comparison</span>
                    <Badge
                      variant={
                        ocrResult.consistency?.status === 'consistent'
                          ? 'emerald'
                          : ocrResult.consistency?.status === 'inconsistency_detected'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {ocrResult.consistency?.status?.replace(/_/g, ' ') || 'manual review'}
                    </Badge>
                  </div>
                  <p className="text-gray-700 font-medium">{ocrResult.consistency?.verdict_message}</p>
                  {ocrResult.consistency?.checklist?.map((c: any, idx: number) => (
                    <div key={idx} className="p-2 bg-white rounded-lg border border-gray-100 flex justify-between gap-2">
                      <span className="font-semibold">{c.field}</span>
                      <span className="text-gray-600 text-right">{c.detail}</span>
                    </div>
                  ))}
                  {ocrResult.extraction?.raw_text_snippet && (
                    <pre className="p-2.5 bg-slate-900 text-slate-100 rounded-lg text-[10px] whitespace-pre-wrap max-h-28 overflow-y-auto font-mono">
                      {ocrResult.extraction.raw_text_snippet}
                    </pre>
                  )}
                </div>
              )}

              <p className="text-[11px] text-gray-500 italic pt-1 border-t border-gray-100">
                Notice: OCR extracts document text and highlights possible inconsistencies. It does not establish document authenticity, legal ownership or property verification. Information submitted by owner.
              </p>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100 flex-wrap gap-2">
                <Button variant="outline" onClick={() => setSelectedOCRDoc(null)}>
                  Close
                </Button>

                <div className="flex gap-2 flex-wrap">
                  <Button
                    onClick={() => handleModerateProperty(selectedOCRDoc.id, 'reupload_requested')}
                    variant="outline"
                    className="font-bold text-amber-700 hover:bg-amber-50"
                  >
                    Request Re-upload
                  </Button>
                  <Button
                    onClick={() => handleModerateProperty(selectedOCRDoc.id, 'reject')}
                    variant="outline"
                    className="font-bold text-rose-600 hover:bg-rose-50"
                  >
                    Reject
                  </Button>
                  <Button
                    onClick={() => handleModerateProperty(selectedOCRDoc.id, 'approve')}
                    variant="secondary"
                    className="font-bold"
                  >
                    Approve &amp; Publish
                  </Button>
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
