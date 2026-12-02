'use client'

import React, { useState, useEffect, useRef } from 'react'
import {
  X,
  Send,
  MessageSquare,
  MapPin,
  CheckCircle2,
  Clock,
  Check,
  AlertCircle,
  Loader2,
  Building2,
  User,
  ShieldCheck
} from 'lucide-react'
import { Button } from './Button'
import { Badge } from './Badge'
import { createClient } from '@/lib/supabase/client'

export interface PropertyChatModalProps {
  isOpen: boolean
  onClose: () => void
  propertyId: string
  propertyTitle: string
  propertyPrice: number
  propertyLocation: string
  propertyImage?: string
  propertyListingType?: string
  ownerId: string
  ownerName: string
  currentUserId?: string
}

export interface ChatMessageItem {
  id: string
  conversation_id: string
  sender_id: string
  content: string
  is_read: boolean
  created_at: string
  sender?: {
    full_name?: string
    role?: string
  }
}

export function PropertyChatModal({
  isOpen,
  onClose,
  propertyId,
  propertyTitle,
  propertyPrice,
  propertyLocation,
  propertyImage,
  propertyListingType = 'rent',
  ownerId,
  ownerName,
  currentUserId,
}: PropertyChatModalProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [inputText, setInputText] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Scroll to bottom of message list
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // Load existing conversation or initialize
  useEffect(() => {
    if (!isOpen || !propertyId || !ownerId) return

    let isMounted = true

    async function initConversation() {
      setIsLoading(true)
      setErrorMsg(null)
      try {
        const supabase = createClient()
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
          setErrorMsg('Please log in to chat with the property owner.')
          setIsLoading(false)
          return
        }

        if (user.id === ownerId) {
          setErrorMsg('You are the owner of this property. Open your Owner Inbox to view customer messages.')
          setIsLoading(false)
          return
        }

        // 1. Fetch or create conversation
        const { data: existingConv } = await supabase
          .from('conversations')
          .select('id')
          .eq('property_id', propertyId)
          .or(`and(customer_id.eq.${user.id},owner_id.eq.${ownerId}),and(customer_id.eq.${ownerId},owner_id.eq.${user.id})`)
          .maybeSingle()

        let activeConvId = existingConv?.id

        if (!activeConvId) {
          // Initialize conversation row
          const { data: createdConv, error: createErr } = await supabase
            .from('conversations')
            .insert({
              property_id: propertyId,
              customer_id: user.id,
              owner_id: ownerId,
            })
            .select('id')
            .single()

          if (!createErr && createdConv) {
            activeConvId = createdConv.id
          }
        }

        if (isMounted) {
          setConversationId(activeConvId || null)
        }

        // 2. Fetch message history
        if (activeConvId) {
          const { data: history, error: msgErr } = await supabase
            .from('messages')
            .select(`
              id,
              conversation_id,
              sender_id,
              content,
              is_read,
              created_at,
              sender:sender_id (full_name)
            `)
            .eq('conversation_id', activeConvId)
            .order('created_at', { ascending: true })

          if (isMounted) {
            if (!msgErr && history) {
              setMessages(history as any)
            }
            setIsLoading(false)
          }

          // Mark unread messages as read
          await supabase
            .from('messages')
            .update({ is_read: true })
            .eq('conversation_id', activeConvId)
            .neq('sender_id', user.id)
        } else {
          if (isMounted) setIsLoading(false)
        }
      } catch (err: unknown) {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : 'Failed to initialize chat'
          setErrorMsg(msg)
          setIsLoading(false)
        }
      }
    }

    initConversation()

    return () => {
      isMounted = false
    }
  }, [isOpen, propertyId, ownerId])

  // Realtime subscription for incoming messages
  useEffect(() => {
    if (!conversationId) return

    const supabase = createClient()
    const channel = supabase
      .channel(`chat_${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessageItem
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
          scrollToBottom()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [conversationId])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  // Send message handler
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || isSending) return

    const contentToSend = inputText.trim()
    setInputText('')
    setIsSending(true)
    setErrorMsg(null)

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          property_id: propertyId,
          recipient_id: ownerId,
          content: contentToSend,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Failed to send message')
      }

      if (data.message) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev
          return [...prev, data.message]
        })
        if (!conversationId && data.conversation_id) {
          setConversationId(data.conversation_id)
        }
        scrollToBottom()
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Message sending error'
      setErrorMsg(msg)
      setInputText(contentToSend) // Restore draft on error
    } finally {
      setIsSending(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-lg h-[92vh] max-h-[720px] shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
        
        {/* CHAT HEADER: Property Thumbnail, Title, Price, Location & Owner */}
        <div className="bg-[#0F2D4A] text-white p-4 border-b border-slate-800 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-[#10B981]/20 text-[#10B981] flex items-center justify-center font-bold">
                <MessageSquare className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-white flex items-center gap-1.5">
                  Chat with Property Owner
                </h3>
                <span className="text-[11px] text-[#10B981] font-semibold flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
                  {ownerName || 'Verified Property Owner'}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              title="Close chat window"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Context Property Preview Card */}
          <div className="bg-slate-800/90 rounded-2xl p-2.5 flex items-center gap-3 border border-slate-700/80">
            <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-900 shrink-0">
              {propertyImage ? (
                <img src={propertyImage} alt={propertyTitle} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-slate-500">
                  <Building2 className="w-6 h-6" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-0.5">
              <h4 className="text-xs font-bold text-white truncate">{propertyTitle}</h4>
              <p className="text-[11px] text-slate-300 flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 text-[#10B981] shrink-0" /> {propertyLocation}
              </p>
              <div className="flex items-center justify-between pt-0.5">
                <span className="text-xs font-extrabold text-[#10B981]">
                  ₹ {propertyPrice?.toLocaleString('en-IN')}
                  {propertyListingType === 'rent' && <span className="text-[10px] text-slate-300 font-normal"> / mo</span>}
                  {propertyListingType === 'lease' && <span className="text-[10px] text-slate-300 font-normal"> / yr</span>}
                </span>
                <span className="text-[9px] uppercase font-bold text-slate-400 bg-slate-900 px-1.5 py-0.5 rounded">
                  For {propertyListingType}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ERROR NOTICE BANNER */}
        {errorMsg && (
          <div className="bg-rose-50 text-rose-700 text-xs px-4 py-2 flex items-center justify-between border-b border-rose-200">
            <div className="flex items-center gap-1.5 truncate">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)} className="text-xs font-bold hover:underline">
              Dismiss
            </button>
          </div>
        )}

        {/* MESSAGE HISTORY STREAM */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFCFB]">
          {isLoading ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400 space-y-2">
              <Loader2 className="w-6 h-6 animate-spin text-[#10B981]" />
              <p className="text-xs font-medium">Loading private message history...</p>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-500 space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="font-bold text-[#0F2D4A] text-sm">Start the Conversation</h4>
                <p className="text-xs text-gray-500 max-w-xs leading-relaxed">
                  Send a private message to <strong>{ownerName}</strong> to ask about property specifications, negotiable terms, or schedule a visit.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 justify-center pt-2">
                <button
                  onClick={() => setInputText(`Hi ${ownerName}, is this property still available for ${propertyListingType}?`)}
                  className="text-[11px] bg-white border border-gray-200 hover:border-[#10B981] text-gray-700 px-3 py-1.5 rounded-full transition-all text-left shadow-2xs"
                >
                  &quot;Is this property still available?&quot;
                </button>
                <button
                  onClick={() => setInputText(`Hello, I would like to schedule a visit to inspect the property in person.`)}
                  className="text-[11px] bg-white border border-gray-200 hover:border-[#10B981] text-gray-700 px-3 py-1.5 rounded-full transition-all text-left shadow-2xs"
                >
                  &quot;I&apos;d like to schedule a visit&quot;
                </button>
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isMe = currentUserId ? msg.sender_id === currentUserId : msg.sender_id !== ownerId
              const timeFormatted = new Date(msg.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}
                >
                  <div
                    className={`max-w-[82%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                      isMe
                        ? 'bg-[#10B981] text-white rounded-tr-xs font-medium'
                        : 'bg-white text-gray-800 border border-gray-200 rounded-tl-xs font-medium'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>

                  <div className="flex items-center gap-1.5 text-[10px] text-gray-400 px-1">
                    <span>{timeFormatted}</span>
                    {isMe && (
                      <span title={msg.is_read ? 'Read by recipient' : 'Sent'}>
                        {msg.is_read ? (
                          <CheckCircle2 className="w-3 h-3 text-[#10B981]" />
                        ) : (
                          <Check className="w-3 h-3 text-gray-400" />
                        )}
                      </span>
                    )}
                  </div>
                </div>
              )
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* MESSAGE INPUT & SEND BAR */}
        <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-gray-200 flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type your message to the owner..."
            className="flex-1 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:bg-white transition-all font-medium"
            disabled={isSending}
          />
          <Button
            type="submit"
            variant="secondary"
            size="md"
            disabled={isSending || !inputText.trim()}
            className="font-bold px-4 py-2.5 rounded-2xl shadow-sm gap-1.5 shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Send</span>
              </>
            )}
          </Button>
        </form>

      </div>
    </div>
  )
}
