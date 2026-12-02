'use client'

import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import {
  MessageSquare,
  Send,
  Building2,
  MapPin,
  Clock,
  CheckCircle2,
  Check,
  User,
  ArrowRight,
  Loader2,
  AlertCircle
} from 'lucide-react'
import { Button } from './Button'
import { Badge } from './Badge'
import { createClient } from '@/lib/supabase/client'

export interface ConversationItem {
  id: string
  property_id: string
  customer_id: string
  owner_id: string
  created_at: string
  updated_at: string
  properties?: {
    id: string
    title: string
    price: number
    city: string
    locality?: string
    image_url?: string
    listing_type?: string
  }
  customer?: {
    id: string
    full_name: string
    role: string
  }
  owner?: {
    id: string
    full_name: string
    role: string
  }
  messages?: Array<{
    content: string
    created_at: string
    is_read: boolean
    sender_id: string
  }>
}

export interface ConversationsInboxProps {
  currentUserId: string
  userRole: 'customer' | 'owner' | 'admin'
}

export function ConversationsInbox({ currentUserId, userRole }: ConversationsInboxProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([])
  const [activeConvId, setActiveConvId] = useState<string | null>(null)
  const [activeMessages, setActiveMessages] = useState<any[]>([])
  const [isLoadingConvs, setIsLoadingConvs] = useState(true)
  const [isLoadingMsgs, setIsLoadingMsgs] = useState(false)
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  // 1. Fetch conversations list
  const fetchConversations = async () => {
    try {
      setIsLoadingConvs(true)
      const res = await fetch('/api/chat')
      const data = await res.json()

      if (res.ok && data.conversations) {
        setConversations(data.conversations)
        if (data.conversations.length > 0 && !activeConvId) {
          setActiveConvId(data.conversations[0].id)
        }
      }
    } catch (err) {
      console.error('Error fetching conversations:', err)
    } finally {
      setIsLoadingConvs(false)
    }
  }

  useEffect(() => {
    fetchConversations()
  }, [])

  // 2. Fetch messages for active conversation
  useEffect(() => {
    if (!activeConvId) return

    let isMounted = true
    setIsLoadingMsgs(true)
    setErrorMsg(null)

    async function loadMessages() {
      try {
        const res = await fetch(`/api/chat?conversation_id=${activeConvId}`)
        const data = await res.json()

        if (res.ok && data.messages && isMounted) {
          setActiveMessages(data.messages)
        }
      } catch (err: unknown) {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : 'Failed to load conversation messages'
          setErrorMsg(msg)
        }
      } finally {
        if (isMounted) setIsLoadingMsgs(false)
      }
    }

    loadMessages()

    // Realtime subscription
    const supabase = createClient()
    const channel = supabase
      .channel(`inbox_chat_${activeConvId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${activeConvId}`,
        },
        (payload) => {
          const newMsg = payload.new
          setActiveMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev
            return [...prev, newMsg]
          })
          scrollToBottom()
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      supabase.removeChannel(channel)
    }
  }, [activeConvId])

  useEffect(() => {
    scrollToBottom()
  }, [activeMessages])

  // Active conversation object
  const activeConversation = conversations.find((c) => c.id === activeConvId)
  const counterpartName =
    userRole === 'owner'
      ? activeConversation?.customer?.full_name || 'Property Seeker'
      : activeConversation?.owner?.full_name || 'Property Owner'

  // Send message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputText.trim() || isSending || !activeConvId) return

    const contentToSend = inputText.trim()
    setInputText('')
    setIsSending(true)

    try {
      const recipientId =
        userRole === 'owner' ? activeConversation?.customer_id : activeConversation?.owner_id

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: activeConvId,
          recipient_id: recipientId,
          content: contentToSend,
        }),
      })

      const data = await res.json()
      if (res.ok && data.message) {
        setActiveMessages((prev) => {
          if (prev.some((m) => m.id === data.message.id)) return prev
          return [...prev, data.message]
        })
        scrollToBottom()
        fetchConversations() // refresh snippet & timestamps in sidebar
      } else {
        throw new Error(data.error || 'Failed to send message')
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Send error'
      setErrorMsg(msg)
      setInputText(contentToSend)
    } finally {
      setIsSending(false)
    }
  }

  if (isLoadingConvs) {
    return (
      <div className="p-12 text-center text-xs text-gray-500 flex flex-col items-center justify-center space-y-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#10B981]" />
        <span>Loading messages and conversations...</span>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="p-12 text-center bg-white rounded-3xl border border-gray-200 text-gray-500 space-y-3 max-w-md mx-auto my-6">
        <div className="w-12 h-12 rounded-full bg-emerald-50 text-[#10B981] flex items-center justify-center mx-auto">
          <MessageSquare className="w-6 h-6" />
        </div>
        <h4 className="font-extrabold text-[#0F2D4A] text-base">No Conversations Yet</h4>
        <p className="text-xs text-gray-500 leading-relaxed">
          {userRole === 'owner'
            ? 'When customers inquire about your property listings or click "Chat with Owner", your private conversations will appear here.'
            : 'When you click "Chat with Owner" on any property details page, your private conversation history will appear here.'}
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-3xl border border-gray-200 shadow-xs overflow-hidden grid grid-cols-1 md:grid-cols-12 h-[680px]">
      
      {/* LEFT PANEL: CONVERSATION LIST */}
      <div className="md:col-span-4 border-r border-gray-200 flex flex-col h-full bg-[#FAFCFB]">
        <div className="p-4 border-b border-gray-200 bg-white">
          <h3 className="font-extrabold text-[#0F2D4A] text-sm flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#10B981]" />
            Conversations ({conversations.length})
          </h3>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-gray-100">
          {conversations.map((conv) => {
            const isSelected = conv.id === activeConvId
            const prop = conv.properties
            const otherParty =
              userRole === 'owner' ? conv.customer?.full_name || 'Customer' : conv.owner?.full_name || 'Owner'
            const orderedMessages =
              conv.messages && conv.messages.length > 0
                ? [...conv.messages].sort(
                    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
                  )
                : []
            const lastMsg =
              orderedMessages.length > 0 ? orderedMessages[orderedMessages.length - 1] : null
            const hasUnread = Boolean(
              lastMsg && !lastMsg.is_read && lastMsg.sender_id !== currentUserId
            )

            return (
              <button
                key={conv.id}
                onClick={() => setActiveConvId(conv.id)}
                className={`w-full p-4 text-left transition-all flex items-start gap-3 hover:bg-slate-50 ${
                  isSelected ? 'bg-emerald-50/60 border-l-4 border-l-[#10B981]' : ''
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-slate-200 shrink-0 overflow-hidden flex items-center justify-center text-slate-500 font-bold">
                  {prop?.image_url ? (
                    <img src={prop.image_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Building2 className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-xs text-[#0F2D4A] truncate">{otherParty}</span>
                    {hasUnread && <span className="w-2 h-2 rounded-full bg-[#10B981]" />}
                  </div>

                  <p className="text-[11px] text-gray-700 font-medium truncate">
                    {prop?.title || 'Property Inquiry'}
                  </p>

                  {lastMsg && (
                    <p className="text-[10px] text-gray-500 truncate">{lastMsg.content}</p>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {/* RIGHT PANEL: ACTIVE CHAT CONTEXT & MESSAGES */}
      <div className="md:col-span-8 flex flex-col h-full bg-white">
        {activeConversation ? (
          <>
            {/* CHAT HEADER: Property Thumbnail, Title, Price & Counterpart */}
            <div className="p-4 border-b border-gray-200 bg-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-slate-100 shrink-0 overflow-hidden">
                  {activeConversation.properties?.image_url ? (
                    <img
                      src={activeConversation.properties.image_url}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                      <Building2 className="w-5 h-5" />
                    </div>
                  )}
                </div>

                <div className="min-w-0">
                  <h4 className="font-extrabold text-xs sm:text-sm text-[#0F2D4A] truncate">
                    {counterpartName}
                  </h4>
                  <p className="text-[11px] text-gray-500 truncate flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-[#10B981]" />
                    {activeConversation.properties?.title || 'Property Conversation'}
                  </p>
                </div>
              </div>

              {activeConversation.properties?.id && (
                <Link
                  href={`/property/${activeConversation.properties.id}`}
                  className="text-xs text-[#10B981] hover:underline font-bold shrink-0 flex items-center gap-1"
                >
                  View Property <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
            </div>

            {/* ERROR NOTIFICATION */}
            {errorMsg && (
              <div className="p-2 bg-rose-50 text-rose-700 text-xs px-4 flex items-center justify-between">
                <span>{errorMsg}</span>
                <button onClick={() => setErrorMsg(null)} className="font-bold">✕</button>
              </div>
            )}

            {/* MESSAGE STREAM */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFCFB]">
              {isLoadingMsgs ? (
                <div className="h-full flex items-center justify-center text-xs text-gray-400">
                  <Loader2 className="w-5 h-5 animate-spin text-[#10B981] mr-2" /> Loading messages...
                </div>
              ) : activeMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-xs text-gray-400 space-y-2">
                  <MessageSquare className="w-8 h-8 text-gray-300" />
                  <span>No messages in this conversation yet. Send the first message below.</span>
                </div>
              ) : (
                activeMessages.map((msg) => {
                  const isMe = msg.sender_id === currentUserId
                  const timeStr = new Date(msg.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1`}
                    >
                      <div
                        className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed shadow-xs ${
                          isMe
                            ? 'bg-[#10B981] text-white rounded-tr-xs font-medium'
                            : 'bg-white text-gray-800 border border-gray-200 rounded-tl-xs font-medium'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>

                      <div className="flex items-center gap-1 text-[10px] text-gray-400 px-1">
                        <span>{timeStr}</span>
                        {isMe && (
                          <span>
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

            {/* INPUT & SEND FORM */}
            <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-gray-200 flex items-center gap-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 bg-gray-50 border border-gray-200 rounded-2xl px-4 py-2.5 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:bg-white"
                disabled={isSending}
              />
              <Button
                type="submit"
                variant="secondary"
                size="md"
                disabled={isSending || !inputText.trim()}
                className="font-bold px-4 py-2.5 rounded-2xl shadow-xs gap-1.5 shrink-0"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span className="hidden sm:inline">Send</span>
              </Button>
            </form>
          </>
        ) : (
          <div className="h-full flex items-center justify-center text-xs text-gray-400">
            Select a conversation on the left to view messages.
          </div>
        )}
      </div>

    </div>
  )
}
