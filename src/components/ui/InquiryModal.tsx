import React, { useState } from 'react'
import { X, Send, MessageSquare, CheckCircle2, Loader2, AlertCircle } from 'lucide-react'
import { Button } from './Button'
import { Input } from './Input'
import { Badge } from './Badge'
import { createClient } from '@/lib/supabase/client'

interface InquiryModalProps {
  isOpen: boolean
  onClose: () => void
  propertyTitle: string
  ownerName: string
  propertyId?: string
  ownerId?: string
}

export function InquiryModal({ isOpen, onClose, propertyTitle, ownerName, propertyId, ownerId }: InquiryModalProps) {
  const [sent, setSent] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    message: `Hello ${ownerName}, I am interested in your property "${propertyTitle}". I would like to schedule a site visit or request additional details.`,
    preferredDate: '',
  })

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)
    setIsSubmitting(true)

    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()

      // If user is logged in and valid propertyId exists, insert into database
      if (user && propertyId && propertyId.length === 36) {
        const recipient = ownerId || user.id
        const fullMessage = formData.preferredDate 
          ? `${formData.message} (Requested Visit Date: ${formData.preferredDate})`
          : formData.message

        const { error: inqErr } = await supabase.from('inquiries').insert({
          property_id: propertyId,
          sender_id: user.id,
          recipient_id: recipient,
          message: fullMessage,
          contact_phone: formData.phone.trim(),
          status: 'unread',
        })

        if (inqErr) throw inqErr

        // Notify recipient
        if (ownerId && ownerId !== user.id) {
          await supabase.from('notifications').insert({
            user_id: ownerId,
            title: 'New Property Inquiry',
            message: `${formData.name || 'An applicant'} sent an inquiry regarding "${propertyTitle}".`,
            link: `/property/${propertyId}`,
            type: 'inquiry',
          })
        }
      }

      setSent(true)
      setTimeout(() => {
        setSent(false)
        onClose()
      }, 2500)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send inquiry'
      setErrorMessage(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-gray-200 p-6 sm:p-8 space-y-6">
        
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="space-y-1">
            <Badge variant="mint" className="gap-1">
              <MessageSquare className="w-3.5 h-3.5 text-[#10B981]" /> Direct Landlord Inquiry
            </Badge>
            <h2 className="text-xl font-extrabold text-[#0F2D4A]">Send Inquiry</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!sent ? (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-gray-200 text-gray-700">
              <p className="font-bold text-[#0F2D4A]">{propertyTitle}</p>
              <p className="text-[11px] text-gray-500">Recipient: {ownerName}</p>
            </div>

            <Input
              label="Your Full Name"
              placeholder="e.g. Ramesh Kumar"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Email"
                type="email"
                placeholder="ramesh@example.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
              <Input
                label="Phone"
                placeholder="+91 98765 43210"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
              />
            </div>

            <div>
              <Input
                label="Preferred Site Visit Date (Optional)"
                type="date"
                value={formData.preferredDate}
                onChange={(e) => setFormData({ ...formData, preferredDate: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                Message to Landlord
              </label>
              <textarea
                rows={3}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                required
              ></textarea>
            </div>

            <Button type="submit" variant="primary" className="w-full font-bold gap-2">
              <Send className="w-4 h-4" /> Send Direct Inquiry
            </Button>
          </form>
        ) : (
          <div className="text-center py-8 space-y-4">
            <CheckCircle2 className="w-12 h-12 text-[#10B981] mx-auto" />
            <h3 className="text-lg font-bold text-[#0F2D4A]">Inquiry Sent Successfully!</h3>
            <p className="text-xs text-gray-600">
              Your message has been transmitted to {ownerName}. You can track replies in your Customer Dashboard.
            </p>
          </div>
        )}

      </div>
    </div>
  )
}
