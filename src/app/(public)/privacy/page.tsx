import React from 'react'
import { Metadata } from 'next'
import { ShieldCheck, Lock, Eye, FileText } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Privacy Policy — PropNexa',
  description: 'Learn how PropNexa protects property deeds, Patta certificates, applicant identity proofs, and personal data.',
}

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="text-center space-y-3">
          <Badge variant="mint" className="gap-1">
            <Lock className="w-4 h-4 text-[#10B981]" /> Privacy & Data Security
          </Badge>
          <h1 className="text-3xl font-extrabold text-[#0F2D4A]">Privacy Policy</h1>
          <p className="text-xs sm:text-sm text-gray-600">
            Last updated: October 2026. Official privacy disclosures for PropNexa property technology platform.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#10B981]" />
              1. Sensitive Property Document Vault & Storage Policies
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-gray-600 leading-relaxed space-y-3">
            <p>
              PropNexa takes the confidentiality of official property title documents (Patta certificates, Encumbrance Certificates - EC, registered Sale Deeds, and Municipal Property Tax Receipts) very seriously. All document uploads are stored in private, encrypted Supabase Storage buckets governed by PostgreSQL Row Level Security (RLS) policies.
            </p>
            <p>
              Direct public web access to raw property deeds is strictly disabled. Short-lived signed URLs are generated server-side solely for verified property owners and platform administrators conducting verification audits.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Eye className="w-5 h-5 text-[#10B981]" />
              2. Transparent Multi-Criteria Matching & Consent-Based Offer Privacy
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-gray-600 leading-relaxed space-y-3">
            <p>
              Property recommendations are computed using a deterministic Weighted Sum Model (WSM) over explicit property search criteria (location, budget, property type, bedrooms, and amenities).
            </p>
            <p>
              Offer transparency displays anonymized, ranked offer amounts only when both the property owner enables transparency and the submitting customer provides explicit consent. Customer names, emails, phone numbers, and private messages are never publicly exposed.
            </p>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  )
}
