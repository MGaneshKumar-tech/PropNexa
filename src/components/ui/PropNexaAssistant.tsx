'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  Sparkles,
  X,
  Send,
  Trash2,
  MapPin,
  BedDouble,
  Maximize2,
  ArrowUpRight,
  ShieldCheck,
  Loader2,
  Bot,
  User as UserIcon,
  MessageCircleQuestion,
} from 'lucide-react'
import type { ExtractedPropertyRequirement } from '@/lib/search/nlRequirementExtractor'
import type { AssistantPropertyCard, AssistantRole } from '@/lib/assistant/assistantService'
import { getCategoryFallbackImage } from '@/lib/utils/propertyFallbackImage'

interface ChatEntry {
  id: string
  sender: 'user' | 'assistant'
  content: string
  sourceCategory?: string
  properties?: AssistantPropertyCard[]
  alternatives?: AssistantPropertyCard[]
  createdAt: string
}

interface AssistantGetResponse {
  success: boolean
  authenticated: boolean
  role: AssistantRole
  conversationId: string | null
  searchContext: ExtractedPropertyRequirement | null
  messages?: Array<{
    id: string
    sender: 'user' | 'assistant'
    content: string
    matched_properties?: AssistantPropertyCard[]
    metadata?: {
      sourceCategory?: string
      hasAlternatives?: boolean
    }
    created_at: string
  }>
}

interface AssistantPostResponse {
  success: boolean
  role: AssistantRole
  conversationId: string | null
  reply: string
  sourceCategory: string
  intent: string
  properties: AssistantPropertyCard[]
  alternatives: AssistantPropertyCard[]
  extractedRequirements: ExtractedPropertyRequirement | null
  nextSearchContext: ExtractedPropertyRequirement | null
  error?: string
}

const GUEST_STORAGE_KEY = 'propnexa_assistant_guest_v1'

const ROLE_BADGE: Record<AssistantRole, { label: string; style: string }> = {
  guest: { label: 'Guest Mode', style: 'bg-white/15 text-emerald-100 border-white/20' },
  customer: { label: 'Customer Mode', style: 'bg-emerald-500/20 text-emerald-100 border-emerald-400/30' },
  owner: { label: 'Owner Mode', style: 'bg-amber-400/20 text-amber-100 border-amber-300/30' },
  admin: { label: 'Admin Mode', style: 'bg-sky-400/20 text-sky-100 border-sky-300/30' },
}

const SUGGESTED_QUESTIONS: Record<AssistantRole, string[]> = {
  guest: [
    'Find me a villa in Ooty under 1 crore',
    'Commercial shops for rent in Madurai under 20000',
    'How does Find My Ideal Property work?',
    'What does OCR verification check?',
  ],
  customer: [
    'Find me a villa in Ooty under 1 crore',
    'Independent houses for rent in Madurai under 30000',
    'Summarize my saved properties and visits',
    'Difference between sale, rent and lease',
  ],
  owner: [
    'How many inquiries and offers do I have?',
    'Which of my properties need verification documents?',
    'How does OCR verification help owners?',
    'Show my listed property performance summary',
  ],
  admin: [
    'Show platform property and user summary counts',
    'How many properties are pending review?',
    'How do I audit owner verification documents?',
  ],
}

function formatInrCompact(amount: number, listingType?: string): string {
  const formatted =
    amount >= 10000000
      ? `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`
      : amount >= 100000
      ? `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`
      : `₹${Math.round(amount).toLocaleString('en-IN')}`
  if (listingType === 'rent') return `${formatted}/mo`
  if (listingType === 'lease') return `${formatted}/yr`
  return formatted
}

function renderFormattedReply(text: string): React.ReactNode {
  return text.split('\n').map((line, idx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g)
    return (
      <span key={idx} className="block leading-relaxed">
        {parts.map((part, pIdx) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={pIdx} className="font-semibold text-[#0F2D4A]">
              {part.slice(2, -2)}
            </strong>
          ) : (
            <React.Fragment key={pIdx}>{part}</React.Fragment>
          )
        )}
        {line === '' && <span className="inline-block h-1" />}
      </span>
    )
  })
}

function AssistantPropertyMiniCard({
  card,
  onNavigate,
}: {
  card: AssistantPropertyCard
  onNavigate: () => void
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const tierLabel =
    card.tier === 'exact'
      ? 'Exact Match'
      : card.tier === 'strong'
      ? 'Strong Match'
      : card.tier === 'alternative'
      ? 'Alternative'
      : 'Listing'
  const tierClasses =
    card.tier === 'exact'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : card.tier === 'strong'
      ? 'bg-sky-50 text-sky-700 border-sky-200'
      : 'bg-amber-50 text-amber-800 border-amber-200'

  return (
    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs hover:border-[#10B981]/60 transition-colors">
      <div className="flex gap-2.5 p-2.5">
        <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0 relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={
              !imgFailed && card.image_url
                ? card.image_url
                : getCategoryFallbackImage(card.category, card.sub_category)
            }
            alt={card.title}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
          {(imgFailed || !card.image_url) && (
            <span className="absolute bottom-0.5 left-0.5 right-0.5 text-center bg-slate-900/80 text-[8px] font-bold text-slate-200 rounded px-1">
              Fallback
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-1 mb-1">
              <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${tierClasses}`}>
                {tierLabel}
              </span>
              {!card.is_demo && (card.verification_stage === 'approved' || card.verification_stage === 'verified') ? (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-600 text-white inline-flex items-center gap-0.5">
                  <ShieldCheck className="w-2.5 h-2.5" />
                  Verified
                </span>
              ) : (
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-[#0F2D4A]">
                  {card.sub_category || card.category}
                </span>
              )}
            </div>

            <p className="text-xs font-bold text-[#0F2D4A] truncate" title={card.title}>
              {card.title}
            </p>
            <p className="text-xs font-extrabold text-[#10B981]">
              {formatInrCompact(card.price, card.listing_type)}
              <span className="text-[10px] font-semibold text-gray-500 ml-1 capitalize">
                • {card.listing_type}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-gray-600 mt-1">
            <span className="inline-flex items-center gap-0.5 truncate max-w-[155px]">
              <MapPin className="w-2.5 h-2.5 text-gray-400 shrink-0" />
              {card.locality ? `${card.locality}, ${card.city}` : card.city}
            </span>
            {card.bedrooms !== null && card.bedrooms > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <BedDouble className="w-2.5 h-2.5 text-gray-400" />
                {card.bedrooms} BHK
              </span>
            )}
            {card.area_sqft !== null && card.area_sqft > 0 && (
              <span className="inline-flex items-center gap-0.5">
                <Maximize2 className="w-2.5 h-2.5 text-gray-400" />
                {card.area_sqft.toLocaleString('en-IN')} sqft
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="px-2.5 py-1.5 bg-slate-50 border-t border-gray-100 flex items-center justify-between gap-2">
        <span className="text-[10px] text-gray-600 truncate" title={card.reason}>
          {card.differences && card.differences.length > 0
            ? `Diff: ${card.differences[0]}`
            : card.reason}
        </span>
        <Link
          href={`/property/${card.id}`}
          onClick={onNavigate}
          className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0F2D4A] text-white text-[10px] font-bold hover:bg-[#19456f] transition-colors"
        >
          View Details <ArrowUpRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  )
}

export function PropNexaAssistant() {
  const pathname = usePathname()
  const portalHintRole: AssistantRole = pathname.startsWith('/admin')
    ? 'admin'
    : pathname.startsWith('/owner')
    ? 'owner'
    : pathname.startsWith('/customer')
    ? 'customer'
    : 'guest'

  const [isOpen, setIsOpen] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [role, setRole] = useState<AssistantRole | null>(null)
  const [authenticated, setAuthenticated] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [searchContext, setSearchContext] = useState<ExtractedPropertyRequirement | null>(null)
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [input, setInput] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null)
  const scrollEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const localMsgSeqRef = useRef(0)
  const syncedRouteScopeRef = useRef<string>('')

  const effectiveRole: AssistantRole = role ?? portalHintRole

  const nextLocalMessageMeta = (prefix: string) => {
    localMsgSeqRef.current += 1
    return {
      id: `${prefix}-${localMsgSeqRef.current}`,
      createdAt: '',
    }
  }

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }, 50)
  }, [])

  const syncHistory = useCallback(async (routeScope: string) => {
    setIsSyncing(true)
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 8000)

    try {
      const res = await fetch('/api/assistant', { cache: 'no-store', signal: controller.signal })
      if (!res.ok) throw new Error('Could not sync PropNexa Assistant')
      const data: AssistantGetResponse = await res.json()
      setRole(data.role || 'guest')
      setAuthenticated(Boolean(data.authenticated))
      setConversationId(data.conversationId || null)
      syncedRouteScopeRef.current = routeScope

      if (data.authenticated) {
        setSearchContext(data.searchContext || null)
        const restored: ChatEntry[] = (data.messages || []).map((m) => {
          const allProps = Array.isArray(m.matched_properties) ? m.matched_properties : []
          return {
            id: m.id,
            sender: m.sender,
            content: m.content,
            sourceCategory: m.metadata?.sourceCategory,
            properties: allProps.filter((p) => p.tier !== 'alternative'),
            alternatives: allProps.filter((p) => p.tier === 'alternative'),
            createdAt: m.created_at,
          }
        })
        if (restored.length > 0) {
          setMessages((prev) => (prev.length === 0 ? restored : prev))
        }
      } else {
        try {
          const cached = sessionStorage.getItem(GUEST_STORAGE_KEY)
          if (cached) {
            const parsed = JSON.parse(cached)
            if (Array.isArray(parsed.messages) && parsed.messages.length > 0) {
              setMessages((prev) => (prev.length === 0 ? parsed.messages : prev))
            }
            if (parsed.searchContext) {
              setSearchContext((prev) => prev ?? parsed.searchContext)
            }
          }
        } catch {
          // Ignore session storage parse issues
        }
      }
      setHasLoaded(true)
    } catch {
      // Non-blocking: assistant UI stays responsive even if background sync fails
      setHasLoaded(true)
    } finally {
      clearTimeout(timeoutId)
      setIsSyncing(false)
    }
  }, [])

  const handleToggleAssistant = () => {
    const nextOpen = !isOpen
    setIsOpen(nextOpen)
    if (nextOpen) {
      const routeScope = pathname.startsWith('/admin')
        ? 'admin'
        : pathname.startsWith('/owner')
        ? 'owner'
        : pathname.startsWith('/customer')
        ? 'customer'
        : pathname === '/login'
        ? 'login'
        : 'public'

      if (!hasLoaded || syncedRouteScopeRef.current !== routeScope) {
        void syncHistory(routeScope)
      }
      setTimeout(() => inputRef.current?.focus(), 40)
    }
  }

  useEffect(() => {
    if (!authenticated && hasLoaded) {
      try {
        sessionStorage.setItem(
          GUEST_STORAGE_KEY,
          JSON.stringify({ messages: messages.slice(-20), searchContext })
        )
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [messages, searchContext, authenticated, hasLoaded])

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim()
    if (!trimmed || isSending) return

    const userMeta = nextLocalMessageMeta('user')
    const optimisticUserMsg: ChatEntry = {
      id: userMeta.id,
      sender: 'user',
      content: trimmed,
      createdAt: userMeta.createdAt,
    }

    setMessages((prev) => [...prev, optimisticUserMsg])
    if (!textOverride) setInput('')
    setErrorMsg(null)
    setLastFailedPrompt(null)
    setIsSending(true)
    scrollToBottom()

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: trimmed,
          conversation_id: conversationId,
          search_context: searchContext,
        }),
      })
      const data: AssistantPostResponse = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Assistant could not process that request.')
      }

      setRole(data.role)
      if (data.conversationId) setConversationId(data.conversationId)
      setSearchContext(data.nextSearchContext || null)

      const botMeta = nextLocalMessageMeta('bot')
      const assistantEntry: ChatEntry = {
        id: botMeta.id,
        sender: 'assistant',
        content: data.reply,
        sourceCategory: data.sourceCategory,
        properties: data.properties || [],
        alternatives: data.alternatives || [],
        createdAt: botMeta.createdAt,
      }
      setMessages((prev) => [...prev, assistantEntry])
      scrollToBottom()
    } catch (err: unknown) {
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Assistant took too long to respond (timed out). Please retry.'
          : err instanceof Error
          ? err.message
          : 'Unable to reach assistant.'
      setErrorMsg(msg)
      setLastFailedPrompt(trimmed)
    } finally {
      clearTimeout(timeoutId)
      setIsSending(false)
    }
  }

  const handleClearChat = async () => {
    setErrorMsg(null)
    setLastFailedPrompt(null)
    setMessages([])
    setSearchContext(null)
    if (authenticated) {
      try {
        const qs = conversationId ? `?conversation_id=${encodeURIComponent(conversationId)}` : ''
        await fetch(`/api/assistant${qs}`, { method: 'DELETE' })
      } catch {
        // Non-blocking clear
      }
      setConversationId(null)
    } else {
      try {
        sessionStorage.removeItem(GUEST_STORAGE_KEY)
      } catch {
        // Ignore
      }
    }
  }

  const roleStyle = ROLE_BADGE[effectiveRole]
  const suggestions = SUGGESTED_QUESTIONS[effectiveRole] || SUGGESTED_QUESTIONS.guest

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {isOpen && (
        <div
          role="dialog"
          aria-label="PropNexa AI Assistant"
          className="mb-3 w-[calc(100vw-1.5rem)] max-w-[420px] h-[min(78dvh,610px)] rounded-2xl bg-white border border-gray-200 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="bg-gradient-to-r from-[#0F2D4A] to-[#17426b] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#34D399]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-extrabold tracking-tight truncate">
                    PropNexa AI Assistant
                  </h2>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${roleStyle.style}`}>
                    {roleStyle.label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 truncate">
                  Real-time property search, account & platform guide
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Clear conversation"
                  aria-label="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close assistant"
                aria-label="Close assistant"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Active Search Context Chip */}
          {searchContext && (searchContext.city || searchContext.property_type || searchContext.transaction_type || searchContext.max_budget) && (
            <div className="px-3.5 py-1.5 bg-emerald-50/80 border-b border-emerald-100 flex items-center justify-between gap-2 text-[11px] text-emerald-900 shrink-0">
              <span className="truncate font-medium">
                Context:{' '}
                {[
                  searchContext.property_type || searchContext.category,
                  searchContext.transaction_type,
                  searchContext.city ? `in ${searchContext.city}` : null,
                  searchContext.max_budget ? `≤ ${formatInrCompact(searchContext.max_budget)}` : null,
                ]
                  .filter(Boolean)
                  .join(' • ')}
              </span>
              <button
                type="button"
                onClick={() => setSearchContext(null)}
                className="text-[10px] font-bold text-emerald-700 hover:underline shrink-0 cursor-pointer"
              >
                Reset filters
              </button>
            </div>
          )}

          {/* Message Feed — Opens Immediately Without Blocking Spinner */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 bg-[#F8FAFC]">
            {isSyncing && messages.length === 0 && (
              <div className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-lg px-2.5 py-1 flex items-center gap-1.5">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Syncing saved assistant context...</span>
              </div>
            )}
            {messages.length === 0 ? (
              <div className="space-y-3 pt-1">
                <div className="rounded-xl bg-white border border-gray-200 p-3.5 shadow-xs">
                  <div className="flex items-center gap-2 mb-1.5">
                    <Bot className="w-4 h-4 text-[#10B981]" />
                    <span className="text-xs font-extrabold text-[#0F2D4A]">
                      Welcome to PropNexa Assistant
                    </span>
                  </div>
                  <p className="text-xs text-gray-600 leading-relaxed">
                    Ask me in plain English to search available properties, compare listings, check PropNexa features, or review your {effectiveRole === 'guest' ? 'discovery options' : `${effectiveRole} workspace`}.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 px-1 flex items-center gap-1">
                    <MessageCircleQuestion className="w-3.5 h-3.5" /> Try asking
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {suggestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="text-left text-xs px-3 py-2 rounded-xl bg-white border border-gray-200 hover:border-[#10B981] hover:bg-emerald-50/40 text-[#0F2D4A] font-medium transition-colors cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((entry) => {
                const isUser = entry.sender === 'user'
                return (
                  <div key={entry.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs shadow-xs ${
                        isUser
                          ? 'bg-[#0F2D4A] text-white rounded-br-sm'
                          : 'bg-white border border-gray-200 text-gray-700 rounded-bl-sm'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        {isUser ? (
                          <UserIcon className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <Bot className="w-3.5 h-3.5 text-[#10B981]" />
                        )}
                        <span className={`text-[10px] font-bold uppercase tracking-wider ${isUser ? 'text-emerald-200' : 'text-gray-400'}`}>
                          {isUser ? 'You' : entry.sourceCategory || 'PropNexa AI'}
                        </span>
                      </div>

                      <div className={isUser ? 'leading-relaxed text-white' : 'space-y-0.5'}>
                        {isUser ? entry.content : renderFormattedReply(entry.content)}
                      </div>

                      {!isUser && entry.content.includes('Yes, show alternatives') && (
                        <button
                          type="button"
                          disabled={isSending}
                          onClick={() => sendMessage('Yes, show alternatives')}
                          className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2D4A] hover:bg-[#17426b] text-white text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Show Similar Category Alternatives
                        </button>
                      )}
                    </div>

                    {/* Exact / Strong Property Cards */}
                    {entry.properties && entry.properties.length > 0 && (
                      <div className="w-full mt-2 space-y-2">
                        {entry.properties.map((card) => (
                          <AssistantPropertyMiniCard
                            key={card.id}
                            card={card}
                            onNavigate={() => setIsOpen(false)}
                          />
                        ))}
                      </div>
                    )}

                    {/* Related Alternative Property Cards */}
                    {entry.alternatives && entry.alternatives.length > 0 && (
                      <div className="w-full mt-2 space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700 px-1">
                          Closest Published Alternatives
                        </p>
                        {entry.alternatives.map((card) => (
                          <AssistantPropertyMiniCard
                            key={card.id}
                            card={card}
                            onNavigate={() => setIsOpen(false)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )
              })
            )}

            {isSending && (
              <div className="flex items-start">
                <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs text-gray-500 flex items-center gap-2 shadow-xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                  Searching real PropNexa data...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700 font-medium flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={() => sendMessage(lastFailedPrompt)}
                    className="shrink-0 font-bold text-[#0F2D4A] underline hover:no-underline cursor-pointer"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendMessage()
            }}
            className="p-2.5 bg-white border-t border-gray-200 flex items-center gap-2 shrink-0"
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about properties, filters, OCR, or account..."
              maxLength={1000}
              disabled={isSending}
              className="flex-1 text-xs px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981] text-[#0F2D4A] placeholder:text-gray-400"
            />
            <button
              type="submit"
              disabled={!input.trim() || isSending}
              aria-label="Send message to assistant"
              className="p-2 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-45 text-white transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={handleToggleAssistant}
        aria-label={isOpen ? 'Minimize PropNexa AI Assistant' : 'Open PropNexa AI Assistant'}
        className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-[#0F2D4A] hover:bg-[#17426b] text-white shadow-xl border border-white/15 transition-all cursor-pointer"
      >
        <span className="w-6 h-6 rounded-full bg-[#10B981] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
          {isOpen ? <X className="w-3.5 h-3.5 text-white" /> : <Sparkles className="w-3.5 h-3.5 text-white" />}
        </span>
        <span className="text-xs font-extrabold tracking-tight pr-0.5">
          {isOpen ? 'Close Assistant' : 'PropNexa AI'}
        </span>
      </button>
    </div>
  )
}
