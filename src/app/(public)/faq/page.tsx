import React from 'react'
import { Metadata } from 'next'
import { HelpCircle, ShieldCheck } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'

export const metadata: Metadata = {
  title: 'FAQ — PropNexa',
  description: 'Frequently asked questions about PropNexa verification, ML tenant evaluation, and document privacy.',
}

export default function FAQPage() {
  const faqs = [
    {
      q: 'What is PropNexa?',
      a: 'PropNexa (Property + Next-Generation Technology) is an intelligent property management platform featuring ML-assisted tenant suitability assessment, ownership proof verification, and distinct workflows for Rent, Lease, and Sale.',
    },
    {
      q: 'Who can use PropNexa?',
      a: 'PropNexa is designed for Non-Resident Indians (NRIs), property owners living away from their assets, landlords, prospective tenants, buyers, commercial lease applicants, and platform administrators.',
    },
    {
      q: 'What ownership evidence is required from property owners?',
      a: 'Owners upload official title proof documents such as Patta certificates, Encumbrance Certificates (EC), registered Sale Deeds, or current Municipal Property Tax Receipts.',
    },
    {
      q: 'Is my personal data and document vault secure?',
      a: 'Yes. All private documents are stored in encrypted Supabase Storage buckets governed by strict Row Level Security (RLS) policies. Access is restricted to authorized owners and platform administrators via signed URLs.',
    },
    {
      q: 'Does the ML suitability scoring discriminate against applicants?',
      a: 'No. The Machine Learning suitability model relies strictly on objective, consented financial metrics (such as rent-to-income ratio and employment stability). Protected traits like gender, caste, religion, or marital status are explicitly excluded.',
    },
    {
      q: 'Can I compare multiple properties before submitting an application?',
      a: 'Yes! Customers can shortlist and compare up to three properties side-by-side based on price, sq.ft, bedrooms, amenities, and location.',
    },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
        <div className="text-center space-y-3">
          <Badge variant="mint">Support Center</Badge>
          <h1 className="text-3xl font-extrabold text-[#0F2D4A]">Frequently Asked Questions</h1>
          <p className="text-sm text-gray-600">Find answers to common questions about PropNexa.</p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <Card key={idx}>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2 text-[#0F2D4A]">
                  <HelpCircle className="w-4 h-4 text-[#10B981] shrink-0" />
                  {faq.q}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-gray-600 leading-relaxed">
                {faq.a}
              </CardContent>
            </Card>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  )
}
