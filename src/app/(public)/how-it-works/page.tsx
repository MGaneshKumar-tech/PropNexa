import React from 'react'
import { Metadata } from 'next'
import Link from 'next/link'
import { UserCheck, Building2, Search, FileText, CheckCircle2, ShieldCheck, ArrowRight } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'How It Works — PropNexa',
  description: 'Detailed guide for property owners, NRIs, buyers, and tenants using PropNexa.',
}

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="mint">Platform Guide</Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F2D4A]">
            How PropNexa Works
          </h1>
          <p className="text-sm sm:text-base text-gray-600">
            Tailored workflows designed for property owners, NRIs, tenants, and buyers.
          </p>
        </div>

        {/* 3 User Journeys */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          
          {/* For Property Owners */}
          <Card className="border-[#0F2D4A]/20">
            <CardHeader className="bg-[#0F2D4A] text-white rounded-t-xl">
              <div className="w-10 h-10 rounded-xl bg-[#10B981] text-[#0F2D4A] flex items-center justify-center font-bold mb-2">
                <Building2 className="w-5 h-5" />
              </div>
              <CardTitle className="text-white text-lg">For Property Owners & NRIs</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-xs text-gray-600">
              <ol className="space-y-3 list-decimal list-inside font-medium">
                <li>Register account as an Owner</li>
                <li>Create listing with title, photos, and price</li>
                <li>Upload title evidence (Patta / EC / Deed)</li>
                <li>Track verification status in dashboard</li>
                <li>Receive applications and review ML tenant scores</li>
              </ol>
              <Link href="/register?role=owner" className="block pt-2">
                <Button variant="primary" size="sm" className="w-full font-bold">Start Listing</Button>
              </Link>
            </CardContent>
          </Card>

          {/* For Tenants */}
          <Card className="border-[#10B981]/30">
            <CardHeader className="bg-[#10B981] text-white rounded-t-xl">
              <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-[#10B981] flex items-center justify-center font-bold mb-2">
                <UserCheck className="w-5 h-5" />
              </div>
              <CardTitle className="text-white text-lg">For Renters & Lease Applicants</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-xs text-gray-600">
              <ol className="space-y-3 list-decimal list-inside font-medium">
                <li>Browse verified rental and lease properties</li>
                <li>Filter by price, location, and BHK configuration</li>
                <li>Submit Rent or Lease application with move-in date</li>
                <li>Upload consented identity and income proof</li>
                <li>Track application approval status in real-time</li>
              </ol>
              <Link href="/explore?listing_type=rent" className="block pt-2">
                <Button variant="secondary" size="sm" className="w-full font-bold">Find Rentals</Button>
              </Link>
            </CardContent>
          </Card>

          {/* For Buyers */}
          <Card className="border-gray-200">
            <CardHeader className="bg-slate-800 text-white rounded-t-xl">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-900 flex items-center justify-center font-bold mb-2">
                <Search className="w-5 h-5" />
              </div>
              <CardTitle className="text-white text-lg">For Property Buyers</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4 text-xs text-gray-600">
              <ol className="space-y-3 list-decimal list-inside font-medium">
                <li>Search verified residential and plot listings</li>
                <li>Review verified title evidence logs</li>
                <li>Compare up to 3 properties side-by-side</li>
                <li>Submit Purchase Readiness application</li>
                <li>Connect directly with verified property owners</li>
              </ol>
              <Link href="/explore?listing_type=sale" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full font-bold">Explore Sales</Button>
              </Link>
            </CardContent>
          </Card>

        </div>
      </main>

      <Footer />
    </div>
  )
}
