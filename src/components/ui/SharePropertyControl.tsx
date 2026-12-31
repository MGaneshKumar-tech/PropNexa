'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Share2, Copy, Check, MessageCircle, ExternalLink } from 'lucide-react'

interface SharePropertyControlProps {
  id: string
  title: string
  price: number
  listingType: string
  city: string
  locality?: string
  compact?: boolean
  className?: string
}

export function buildPublicShareUrl(id: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/property/${id}`
  }
  return `https://propnexa-neon.vercel.app/property/${id}`
}

export function buildShareSummaryText({
  title,
  price,
  listingType,
  city,
  locality,
}: Omit<SharePropertyControlProps, 'id' | 'compact' | 'className'>): string {
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(price) || 0)
  const unit = listingType === 'rent' ? ' / mo' : listingType === 'lease' ? ' / yr' : ''
  const loc = locality ? `${locality}, ${city}` : city
  return `${title} — ${formatted}${unit} (${listingType.toUpperCase()}) in ${loc}`
}

export function SharePropertyControl({
  id,
  title,
  price,
  listingType,
  city,
  locality,
  compact = false,
  className = '',
}: SharePropertyControlProps) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [open])

  const shareUrl = buildPublicShareUrl(id)
  const summaryText = buildShareSummaryText({ title, price, listingType, city, locality })
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${summaryText}\n${shareUrl}`)}`

  const copyLink = async (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setFeedback('Property link copied!')
      setTimeout(() => {
        setCopied(false)
        setFeedback(null)
      }, 2200)
    } catch {
      setFeedback('Copy unavailable — use link below.')
    }
  }

  const handlePrimaryShare = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: summaryText,
          url: shareUrl,
        })
        return
      } catch (err: unknown) {
        // If user cancelled native share, don't force menu; otherwise fall back to copy/WhatsApp popover
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    setOpen((prev) => !prev)
  }

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={handlePrimaryShare}
        title="Share Property"
        aria-label="Share Property"
        className={
          compact
            ? 'p-2 rounded-full backdrop-blur-md bg-white/85 text-gray-700 hover:bg-white hover:text-[#10B981] transition-all cursor-pointer'
            : 'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-[#0F2D4A] hover:border-[#10B981] hover:bg-emerald-50/40 transition-colors cursor-pointer'
        }
      >
        {copied ? (
          <Check className={compact ? 'w-4 h-4 text-[#10B981]' : 'w-4 h-4 text-[#10B981]'} />
        ) : (
          <Share2 className={compact ? 'w-4 h-4' : 'w-4 h-4 text-[#10B981]'} />
        )}
        {!compact && <span>{copied ? 'Copied Link!' : 'Share'}</span>}
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 mt-2 w-60 bg-white rounded-2xl shadow-xl border border-gray-200 p-2.5 z-50 space-y-1.5 text-left"
        >
          <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 px-1.5">
            Share Listing
          </p>
          <button
            type="button"
            onClick={copyLink}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-[#0F2D4A] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              {copied ? <Check className="w-3.5 h-3.5 text-[#10B981]" /> : <Copy className="w-3.5 h-3.5 text-gray-500" />}
              {copied ? 'Link Copied!' : 'Copy Property Link'}
            </span>
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-800 bg-emerald-50/70 hover:bg-emerald-100 transition-colors"
          >
            <span className="flex items-center gap-2">
              <MessageCircle className="w-3.5 h-3.5 text-[#10B981]" />
              Share via WhatsApp
            </span>
            <ExternalLink className="w-3 h-3 text-emerald-600" />
          </a>

          {feedback && (
            <p className="text-[10px] font-semibold text-[#10B981] px-1.5">{feedback}</p>
          )}
        </div>
      )}
    </div>
  )
}
