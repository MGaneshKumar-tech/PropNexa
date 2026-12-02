'use client'

import React, { useState } from 'react'
import { Mail, MapPin, Send, CheckCircle2, ShieldCheck, Clock, MessageSquare } from 'lucide-react'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { createClient } from '@/lib/supabase/client'

export default function ContactPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [subject, setSubject] = useState('General Enquiry')
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('audit_logs').insert({
          user_id: user.id,
          action: 'SUPPORT_CONTACT_SUBMITTED',
          entity_type: 'support',
          metadata: { subject, name, email, preview: message.slice(0, 120) },
        })
      }
      if (typeof window !== 'undefined') {
        const mailtoSubject = encodeURIComponent(`[PropNexa Support: ${subject}] From ${name}`)
        const mailtoBody = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`)
        window.location.href = `mailto:support@propnexa.com?subject=${mailtoSubject}&body=${mailtoBody}`
      }
      setSubmitted(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFCFB]">
      <Header />

      <main className="flex-1 w-full py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <Badge variant="mint" className="gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-[#10B981]" />
              Get in Touch
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0F2D4A]">
              Contact PropNexa Support
            </h1>
            <p className="text-sm sm:text-base text-gray-600">
              Have questions about property listings, matching criteria, or title moderation? Our support team is here to assist.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Contact Details Card */}
            <div className="lg:col-span-5 space-y-6">
              <Card className="border-[#0F2D4A]/10 shadow-xs">
                <CardHeader>
                  <CardTitle className="text-lg text-[#0F2D4A]">Platform Helpdesk</CardTitle>
                  <CardDescription className="text-xs">
                    Direct communication channels for seekers, owners, and partners.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5 text-xs text-gray-700">
                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#10B981] flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Support Email</span>
                      <a href="mailto:support@propnexa.com" className="text-sm font-semibold text-[#0F2D4A] hover:text-[#10B981]">
                        support@propnexa.com
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0F2D4A] flex items-center justify-center shrink-0">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Operating Hub</span>
                      <span className="text-xs font-semibold text-[#0F2D4A]">
                        Chennai & Bengaluru Metro Tech Hubs, India
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-gray-400 block">Operational Hours</span>
                      <span className="text-xs font-semibold text-[#0F2D4A]">
                        Monday – Friday, 9:00 AM – 6:00 PM IST
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Safety Banner */}
              <div className="bg-emerald-50 border border-emerald-200/80 rounded-2xl p-5 space-y-2 text-xs">
                <div className="flex items-center gap-2 text-[#0F2D4A] font-bold">
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span>Consumer Protection Notice</span>
                </div>
                <p className="text-gray-600 leading-relaxed">
                  PropNexa staff will never ask for your account password or banking PIN. Private messaging with property owners is safely conducted within the platform conversation workspace.
                </p>
              </div>
            </div>

            {/* Contact Form */}
            <div className="lg:col-span-7">
              <Card className="border-[#0F2D4A]/10 shadow-sm">
                <CardHeader>
                  <CardTitle className="text-lg text-[#0F2D4A]">Send Us a Message</CardTitle>
                  <CardDescription className="text-xs">
                    Fill out the form below and we will respond within 24 business hours.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {submitted ? (
                    <div className="text-center py-10 space-y-3">
                      <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#10B981] flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <h3 className="text-lg font-bold text-[#0F2D4A]">Message Received</h3>
                      <p className="text-xs text-gray-600 max-w-md mx-auto">
                        Thank you for reaching out, <strong>{name}</strong>. A support specialist will review your enquiry and contact you at <strong>{email}</strong> shortly.
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSubmitted(false)
                          setName('')
                          setEmail('')
                          setMessage('')
                        }}
                        className="mt-4"
                      >
                        Send Another Message
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-700">Full Name</label>
                          <Input
                            required
                            placeholder="Your full name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-gray-700">Email Address</label>
                          <Input
                            required
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-700">Topic / Category</label>
                        <select
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          className="w-full text-xs font-medium rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          <option value="General Enquiry">General Platform Enquiry</option>
                          <option value="Listing Verification">Property Listing & Verification Review</option>
                          <option value="Smart Matching">Smart Property Matching & Preferences</option>
                          <option value="Visit Scheduling">Visit Scheduling & Conflict Inquiries</option>
                          <option value="Account & Security">Account & Security Support</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-gray-700">Your Message</label>
                        <textarea
                          required
                          rows={5}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="How can we assist you with your property search or management?"
                          className="w-full text-xs font-medium rounded-xl border border-gray-200 bg-white p-3 text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>

                      <Button
                        type="submit"
                        variant="secondary"
                        disabled={submitting}
                        className="w-full font-bold gap-2 shadow-xs"
                      >
                        <Send className="w-4 h-4" />
                        {submitting ? 'Sending Message...' : 'Submit Message'}
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  )
}
