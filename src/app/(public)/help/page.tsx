import React from 'react'
import { Metadata } from 'next'
import Link from 'next/link'
import { 
  HelpCircle, 
  ShieldCheck, 
  SlidersHorizontal, 
  CalendarCheck, 
  Lock, 
  Eye, 
  Building2, 
  Users, 
  MessageSquare,
  FileCheck2,
  ArrowRight
} from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card'
import { Button, buttonVariants } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Help & Support — PropNexa',
  description: 'Learn how PropNexa smart property matching, owner listing management, private offers, and visit booking work.',
}

export default function HelpPage() {
  const sections = [
    {
      title: 'Smart Property Matching',
      icon: <SlidersHorizontal className="w-5 h-5 text-[#10B981]" />,
      faqs: [
        {
          q: 'How does Smart Property Matching work?',
          a: 'PropNexa uses a Weighted Sum Model (WSM) combining location, budget, layout, bedrooms, and amenities into a transparent 0–100 score. Mismatched listing types (e.g. rent vs sale) are filtered out automatically.',
        },
        {
          q: 'What is the "Find My Ideal Property" wizard?',
          a: 'A 7-step guided questionnaire that captures your strict requirements (must-haves) and flexible preferences (nice-to-haves) to instantly calculate your highest-matching properties.',
        },
        {
          q: 'What is Interested Customers (Reverse Matching)?',
          a: 'Property owners can review active anonymized seeker preferences to see who is actively looking for properties matching their specifications, enabling proactive inquiries.',
        },
      ],
    },
    {
      title: 'Listing & Moderation',
      icon: <Building2 className="w-5 h-5 text-[#0F2D4A]" />,
      faqs: [
        {
          q: 'How do property owners submit listings?',
          a: 'Owners enter property specifications, upload photos, and can attach title evidence (Patta, EC, Sale Deed) in their Owner Workspace under Create Listing.',
        },
        {
          q: 'What does the document check do?',
          a: 'OCR extracts text from uploaded documents to identify potential inconsistencies in survey numbers or names. Note: OCR extracts document text and highlights possible inconsistencies. It does not establish document authenticity, legal ownership or property verification.',
        },
        {
          q: 'Can owners edit existing listings?',
          a: 'Yes, owners can update pricing, descriptions, amenities, and photos directly from the Listings tab in their Owner Workspace.',
        },
      ],
    },
    {
      title: 'Offers & Visit Scheduling',
      icon: <CalendarCheck className="w-5 h-5 text-purple-600" />,
      faqs: [
        {
          q: 'How does Private Offer Display work?',
          a: 'When an owner enables offer visibility and a customer gives explicit consent, the offer amount is displayed anonymously (e.g., "Customer A: ₹45,000"). Customer identities, phone numbers, and private notes are never made public.',
        },
        {
          q: 'What is the 3-Hour Visit Rule?',
          a: 'To allow owners sufficient travel and preparation time between property showings, visit appointments with the same owner require a mandatory 3-hour (180-minute) buffer, enforced by database concurrency locks.',
        },
        {
          q: 'Can I cancel or reschedule a scheduled visit?',
          a: 'Yes. Customers and owners can cancel or reschedule upcoming appointments through their respective dashboard tabs, immediately freeing the reserved time slot.',
        },
      ],
    },
    {
      title: 'Account Security & Privacy',
      icon: <Lock className="w-5 h-5 text-emerald-600" />,
      faqs: [
        {
          q: 'Is my personal contact information public?',
          a: 'Never. Email addresses and phone numbers are strictly protected by PostgreSQL Row-Level Security (RLS) policies. Communication occurs inside PropNexa conversations.',
        },
        {
          q: 'Who has administrative access?',
          a: 'PropNexa strictly enforces a single platform administrator architecture at the database level. Public registration is limited to property seekers and owners.',
        },
      ],
    },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <Badge variant="mint" className="gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-[#10B981]" />
            Knowledge Base
          </Badge>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F2D4A]">
            Help & Support Center
          </h1>
          <p className="text-sm sm:text-base text-gray-600">
            Answers to common questions about finding properties, managing listings, offer transparency, and scheduling.
          </p>
        </div>

        {/* Section List */}
        <div className="space-y-10">
          {sections.map((sec, idx) => (
            <div key={idx} className="space-y-4">
              <div className="flex items-center gap-2.5 pb-2 border-b border-gray-200">
                {sec.icon}
                <h2 className="text-lg font-bold text-[#0F2D4A]">{sec.title}</h2>
              </div>
              <div className="grid grid-cols-1 gap-4">
                {sec.faqs.map((faq, fIdx) => (
                  <Card key={fIdx} className="border-gray-100 shadow-xs hover:border-[#10B981]/50 transition-colors">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-bold text-[#0F2D4A] flex items-start gap-2">
                        <span className="text-[#10B981] font-extrabold">Q.</span>
                        {faq.q}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-gray-600 leading-relaxed pl-7">
                      {faq.a}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Need more help banner */}
        <div className="bg-[#0F2D4A] text-white rounded-3xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-xl font-bold">Have a question that is not covered here?</h3>
            <p className="text-xs text-slate-300">Our customer support and property desk team is ready to assist you.</p>
          </div>
          <Link
            href="/contact"
            className={buttonVariants({ variant: 'secondary', className: 'shrink-0 font-bold gap-2' })}
          >
            <MessageSquare className="w-4 h-4" /> Contact Us <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </main>

      <Footer />
    </div>
  )
}
