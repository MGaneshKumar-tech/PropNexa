import React from 'react'
import { Metadata } from 'next'
import { ShieldCheck, FileCheck, Search, AlertTriangle, Eye, CheckCircle2, Lock } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Property Verification Process — PropNexa',
  description: 'Learn how PropNexa checks Patta, EC, Sale Deeds, and owner identity evidence to protect landlords and buyers.',
}

export default function VerificationProcessPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <Badge variant="mint" className="gap-1">
            <ShieldCheck className="w-4 h-4 text-[#10B981]" /> Verification Architecture
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F2D4A]">
            Smart Property Verification Pipeline
          </h1>
          <p className="text-sm sm:text-base text-gray-600 leading-relaxed">
            PropNexa bridges property ownership evidence with automated OCR text extractions and administrative review workflows to combat fraud, duplicate listings, and phantom landlords.
          </p>
        </div>

        {/* 5-Step Pipeline Cards */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-[#10B981] font-bold flex items-center justify-center shrink-0 text-sm">
                Stage 1
              </div>
              <div>
                <CardTitle className="text-base">Identity Checked</CardTitle>
                <CardDescription className="text-xs">Landlord Account & Contact Credential Validation</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-gray-600 leading-relaxed">
              Every property owner registers via Supabase Auth with verified email and phone credentials. Role-based security policies (RLS) enforce that only authenticated owners can initiate listing submissions.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-[#10B981] font-bold flex items-center justify-center shrink-0 text-sm">
                Stage 2
              </div>
              <div>
                <CardTitle className="text-base">Ownership Evidence Submitted</CardTitle>
                <CardDescription className="text-xs">Encrypted Document Upload to Private Storage</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-gray-600 leading-relaxed">
              Owners upload sensitive ownership proofs (Patta, Encumbrance Certificate - EC, registered Sale Deed, or recent Municipal Property Tax Receipts) into private, encrypted Supabase Storage buckets.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-[#10B981] font-bold flex items-center justify-center shrink-0 text-sm">
                Stage 3
              </div>
              <div>
                <CardTitle className="text-base">Evidence Reviewed (OCR & Cross-Document Check)</CardTitle>
                <CardDescription className="text-xs">Automated Extraction & Text Consistency Audit</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-gray-600 leading-relaxed">
              The system extracts document text to cross-check land survey numbers, owner names, and address details. Duplicate image hashing ensures the same property isn&apos;t listed under multiple fraudulent profiles.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#0F2D4A] text-[#10B981] font-bold flex items-center justify-center shrink-0 text-sm">
                Stage 4
              </div>
              <div>
                <CardTitle className="text-base">Listing Moderated by Admin</CardTitle>
                <CardDescription className="text-xs">Human Review Queue & Re-upload Request System</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-gray-600 leading-relaxed">
              Platform administrators review flag signals, suspicious listing reports, and document clarity. If a document is blurred or incomplete, a formal re-upload request is issued to the owner.
            </CardContent>
          </Card>

          <Card className="border-emerald-300 bg-emerald-50/20">
            <CardHeader className="flex flex-row items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#10B981] text-white font-bold flex items-center justify-center shrink-0 text-sm">
                Stage 5
              </div>
              <div>
                <CardTitle className="text-base text-[#0F2D4A]">Listing Approved & Verified Badge Issued</CardTitle>
                <CardDescription className="text-xs">Public Search Visibility Enabled</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-gray-600 leading-relaxed">
              Once verified, the property receives the PropNexa Verified Badge and goes live on the public discovery portal with high trust ranking for tenants and buyers.
            </CardContent>
          </Card>
        </div>

        {/* Legal Disclaimer Box */}
        <div className="bg-amber-50 border border-amber-200 p-5 rounded-2xl flex items-start gap-3 text-xs text-amber-800">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block text-amber-900">Legal Disclaimer & Document Limitation</span>
            <p>
              OCR extracts document text and highlights possible inconsistencies. It does not establish document authenticity, legal ownership or property verification. PropNexa verification is an administrative evidence check and anti-fraud decision support system, and does not replace formal legal title opinions or government sub-registrar office registration procedures.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
