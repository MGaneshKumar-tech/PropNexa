import React from 'react'
import { Metadata } from 'next'
import Link from 'next/link'
import { 
  Building2, 
  ShieldCheck, 
  Sparkles, 
  SlidersHorizontal, 
  CalendarCheck, 
  CheckCircle2, 
  Lock, 
  ArrowRight,
  Eye,
  FileCheck2,
  Users
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'About PropNexa — Next-Generation Property Discovery & Management',
  description: 'Intelligent real-estate platform powered by Multi-Criteria Decision-Making (MCDM), private offer display, and conflict-free visit scheduling.',
}

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 w-full py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          
          {/* Hero Section */}
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <Badge variant="mint" className="gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#10B981]" /> Property + Next-Generation Technology
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-[#0F2D4A] tracking-tight">
              About PropNexa
            </h1>
            <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
              PropNexa replaces the chaos of conventional real-estate portals with mathematical precision, transparent offer insights, and strict data privacy.
            </p>
          </div>

          {/* Platform Identity Card */}
          <Card className="border-[#0F2D4A]/10 shadow-sm overflow-hidden">
            <CardHeader className="bg-[#0F2D4A] text-white p-6 sm:p-8">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-[#10B981]">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <CardTitle className="text-xl text-white">Our Mission & Principles</CardTitle>
                  <CardDescription className="text-xs text-slate-300">
                    Engineered for property seekers, owners, and institutional managers.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-6 sm:p-8 space-y-6 text-xs sm:text-sm text-gray-700 leading-relaxed">
              <p>
                PropNexa was created to solve core flaws in traditional real-estate portals: rigid search filters that hide near-perfect matches, misleading duplicate listings, lack of transparent offer feedback, and disorganized visit scheduling.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                  <h4 className="font-bold text-[#0F2D4A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> Mathematical Matching
                  </h4>
                  <p className="text-xs text-gray-600">
                    Continuous multi-attribute scoring using the Weighted Sum Model (WSM) balances location, budget, layout, and amenities without arbitrary binary drop-offs.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                  <h4 className="font-bold text-[#0F2D4A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> Private Offer Display
                  </h4>
                  <p className="text-xs text-gray-600">
                    Transparent market competition without compromising seeker privacy. Only consented, anonymized offers appear publicly when owners activate transparency.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
                  <h4 className="font-bold text-[#0F2D4A] flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" /> Conflict-Free Visits
                  </h4>
                  <p className="text-xs text-gray-600">
                    Interval overlap detection and the 3-hour same-owner buffer guarantee that owners and seekers never experience double-booked appointments.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Pillars Grid */}
          <div className="space-y-6">
            <div className="text-center max-w-2xl mx-auto space-y-2">
              <h2 className="text-2xl font-bold text-[#0F2D4A]">Engineered for Trust & Reliability</h2>
              <p className="text-xs text-gray-500">Every feature is backed by database-level security and deterministic logic.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="hover:border-[#10B981]/50 transition-colors">
                <CardHeader>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center mb-2">
                    <Lock className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base text-[#0F2D4A]">Strict Row-Level Security</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-gray-600 leading-relaxed">
                  PostgreSQL Row-Level Security (RLS) ensures that private customer details, uploaded title deeds, and non-consented offers remain completely inaccessible to unauthorized parties.
                </CardContent>
              </Card>

              <Card className="hover:border-[#10B981]/50 transition-colors">
                <CardHeader>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0F2D4A] flex items-center justify-center mb-2">
                    <FileCheck2 className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base text-[#0F2D4A]">Document Detail Check</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-gray-600 leading-relaxed">
                  Optical Character Recognition (OCR) assists administrators in comparing document text (Patta, EC, Sale Deeds) for consistency. Inconsistencies are flagged for human review.
                </CardContent>
              </Card>

              <Card className="hover:border-[#10B981]/50 transition-colors">
                <CardHeader>
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-2">
                    <Users className="w-5 h-5" />
                  </div>
                  <CardTitle className="text-base text-[#0F2D4A]">Single Administrator Architecture</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-gray-600 leading-relaxed">
                  Platform governance enforces exactly one administrative account via a database partial unique index, preventing unauthorized role elevation or multiple admin sprawl.
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Legal Disclaimer Box */}
          <div className="bg-amber-50/70 border border-amber-200/80 p-6 rounded-3xl space-y-2 text-xs text-amber-900">
            <span className="font-bold text-sm block text-amber-950">Important Legal & Document Notice</span>
            <p className="leading-relaxed text-amber-800">
              OCR extracts document text and highlights possible inconsistencies. It does not establish document authenticity, legal ownership or property verification. PropNexa provides decision-support tools and recommendations; all property transactions should undergo formal legal title verification and registration at the relevant government sub-registrar office.
            </p>
          </div>

          {/* Call to action */}
          <div className="text-center pt-6 space-y-4">
            <h3 className="text-xl font-bold text-[#0F2D4A]">Explore PropNexa Today</h3>
            <div className="flex flex-wrap justify-center gap-4">
              <Link href="/explore">
                <Button variant="secondary" className="font-bold">
                  Explore Properties
                </Button>
              </Link>
              <Link href="/help">
                <Button variant="outline" className="font-bold">
                  Read Help & Support
                </Button>
              </Link>
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  )
}
