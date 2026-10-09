import React from 'react'
import { Metadata } from 'next'
import { FileText, ShieldAlert, CheckCircle2 } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'Terms of Service — PropNexa',
  description: 'Terms of service and legal disclaimers for PropNexa property management and verification.',
}

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="text-center space-y-3">
          <Badge variant="mint" className="gap-1">
            <FileText className="w-4 h-4 text-[#10B981]" /> Legal Terms & Platform Use
          </Badge>
          <h1 className="text-3xl font-extrabold text-[#0F2D4A]">Terms of Service</h1>
          <p className="text-xs sm:text-sm text-gray-600">
            Terms governing property listings, verification badges, and applicant workflows on PropNexa.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-600" />
              1. Title Evidence Verification Disclaimer
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-gray-600 leading-relaxed space-y-3">
            <p>
              PropNexa performs administrative evidence checks, OCR survey number extractions, and document consistency audits to assist property owners and applicants in preventing fraud.
            </p>
            <p>
              PropNexa verification does not constitute a legal guarantee of ownership, official government title certification, or a substitute for formal legal title opinions or Sub-Registrar Office searches.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#10B981]" />
              2. User Obligations & Listing Accuracy
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-gray-600 leading-relaxed space-y-3">
            <p>
              Property owners warrant that all property photos, address details, Patta certificates, and financial figures submitted to PropNexa are authentic and up-to-date.
            </p>
            <p>
              Platform administrators reserve the right to suspend or reject listings that show high duplicate scores, blurry document submissions, or suspicious activity.
            </p>
          </CardContent>
        </Card>
      </main>

      <Footer />
    </div>
  )
}
