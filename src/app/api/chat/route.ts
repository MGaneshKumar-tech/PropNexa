import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { chatMessageSchema } from '@/lib/validation/schemas.ts'
import { isVideoUrl } from '@/lib/supabase/storage'

export async function GET(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const conversationId = searchParams.get('conversation_id')
    const userId = authResult.context.user.id

    // Fetch messages for a specific conversation
    if (conversationId) {
      // Verify user is a participant
      const { data: conv, error: convErr } = await supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single()

      if (convErr || !conv) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      }

      const isParticipant =
        conv.customer_id === userId ||
        conv.owner_id === userId ||
        authResult.context.profile.role === 'admin'

      if (!isParticipant) {
        return NextResponse.json({ error: 'Unauthorized to access this conversation' }, { status: 403 })
      }

      const { data: messages, error: msgErr } = await supabase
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
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })

      if (msgErr) return NextResponse.json({ error: msgErr.message }, { status: 500 })

      // Mark received messages as read
      await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .neq('sender_id', userId)

      return NextResponse.json({ success: true, conversation: conv, messages })
    }

    // Default: List all conversations for the user
    const { data: conversations, error: listErr } = await supabase
      .from('conversations')
      .select(`
        id,
        property_id,
        customer_id,
        owner_id,
        created_at,
        updated_at,
        properties (id, title, price, city, property_images (image_url, is_primary)),
        customer:customer_id (id, full_name),
        owner:owner_id (id, full_name),
        messages (content, created_at, is_read, sender_id)
      `)
      .or(`customer_id.eq.${userId},owner_id.eq.${userId}`)
      .order('updated_at', { ascending: false })

    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 500 })

    const enrichedConversations = (conversations || []).map((conv: any) => {
      const sortedMessages = Array.isArray(conv.messages)
        ? [...conv.messages].sort(
            (a: any, b: any) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
          )
        : []

      const rawImages = Array.isArray(conv.properties?.property_images)
        ? conv.properties.property_images
        : []
      const coverPhoto =
        rawImages.find((img: any) => img.is_primary && !isVideoUrl(img.image_url))?.image_url ||
        rawImages.find((img: any) => !isVideoUrl(img.image_url))?.image_url ||
        null

      return {
        ...conv,
        messages: sortedMessages,
        properties: conv.properties
          ? {
              id: conv.properties.id,
              title: conv.properties.title,
              price: conv.properties.price,
              city: conv.properties.city,
              image_url: coverPhoto,
            }
          : null,
      }
    })

    return NextResponse.json({ success: true, conversations: enrichedConversations })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Chat retrieval failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const body = await request.json()
    const { property_id, recipient_id, content } = body
    const senderId = authResult.context.user.id

    if (!content || !content.trim() || content.trim().length > 3000) {
      return NextResponse.json({ error: 'Message content must be between 1 and 3000 characters' }, { status: 400 })
    }

    let conversationId = body.conversation_id
    let resolvedRecipientId: string | null = recipient_id || null

    // If starting a new conversation from property card / enquiry
    if (!conversationId) {
      if (!property_id || !recipient_id) {
        return NextResponse.json({ error: 'Property ID and recipient ID required for new conversation' }, { status: 400 })
      }
      if (recipient_id === senderId) {
        return NextResponse.json({ error: 'Cannot start a conversation with yourself' }, { status: 400 })
      }

      // Resolve actual property owner from properties table to ensure valid conversation linkage
      const { data: prop, error: propErr } = await supabase
        .from('properties')
        .select('owner_id')
        .eq('id', property_id)
        .single()

      if (propErr || !prop) {
        return NextResponse.json({ error: 'Property listing not found' }, { status: 404 })
      }

      const ownerId = prop.owner_id
      const customerId = senderId === ownerId ? recipient_id : senderId

      if (customerId === ownerId) {
        return NextResponse.json({ error: 'Cannot start a conversation with yourself' }, { status: 400 })
      }

      if (senderId !== ownerId && recipient_id !== ownerId) {
        return NextResponse.json({ error: 'Conversation recipient must be the property owner' }, { status: 400 })
      }

      // Check if conversation already exists between this customer and property owner
      const { data: existingConv } = await supabase
        .from('conversations')
        .select('id, customer_id, owner_id')
        .eq('property_id', property_id)
        .eq('customer_id', customerId)
        .eq('owner_id', ownerId)
        .maybeSingle()

      if (existingConv) {
        conversationId = existingConv.id
        resolvedRecipientId = existingConv.customer_id === senderId ? existingConv.owner_id : existingConv.customer_id
      } else {
        const { data: createdConv, error: convCreateErr } = await supabase
          .from('conversations')
          .insert({
            property_id,
            customer_id: customerId,
            owner_id: ownerId,
          })
          .select()
          .single()

        if (convCreateErr) {
          return NextResponse.json({ error: convCreateErr.message }, { status: 500 })
        }
        conversationId = createdConv.id
        resolvedRecipientId = customerId === senderId ? ownerId : customerId
      }
    } else {
      // Verify sender is an authorized participant of this conversation
      const { data: conv, error: convErr } = await supabase
        .from('conversations')
        .select('id, customer_id, owner_id')
        .eq('id', conversationId)
        .single()

      if (convErr || !conv) {
        return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      }

      if (conv.customer_id !== senderId && conv.owner_id !== senderId && authResult.context.profile.role !== 'admin') {
        return NextResponse.json({ error: 'Forbidden: You are not a participant in this conversation' }, { status: 403 })
      }

      resolvedRecipientId = conv.customer_id === senderId ? conv.owner_id : conv.customer_id
    }

    // Insert message into conversation
    const { data: newMessage, error: msgError } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: senderId,
        content: content.trim(),
        is_read: false,
      })
      .select()
      .single()

    if (msgError) {
      return NextResponse.json({ error: msgError.message }, { status: 500 })
    }

    // Update conversation timestamp
    await supabase
      .from('conversations')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', conversationId)

    // Notify recipient
    if (resolvedRecipientId && resolvedRecipientId !== senderId) {
      await supabase.from('notifications').insert({
        user_id: resolvedRecipientId,
        title: 'New Message',
        message: `${authResult.context.profile.full_name}: ${content.trim().slice(0, 80)}`,
        link: authResult.context.profile.role === 'owner' ? '/customer?tab=inquiries' : '/owner?tab=inquiries',
        type: 'new_message',
      })
    }

    return NextResponse.json({ success: true, message: newMessage, conversation_id: conversationId })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Message sending failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
