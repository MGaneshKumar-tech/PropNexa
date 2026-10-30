import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { chatMessageSchema } from '@/lib/validation/schemas.ts'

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
          sender:sender_id (full_name, role)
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
        properties (id, title, price, city),
        customer:customer_id (id, full_name, role),
        owner:owner_id (id, full_name, role),
        messages (content, created_at, is_read, sender_id)
      `)
      .or(`customer_id.eq.${userId},owner_id.eq.${userId}`)
      .order('updated_at', { ascending: false })

    if (listErr) return NextResponse.json({ error: listErr.message }, { status: 500 })

    return NextResponse.json({ success: true, conversations })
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

    if (!content || !content.trim()) {
      return NextResponse.json({ error: 'Message content cannot be empty' }, { status: 400 })
    }

    let conversationId = body.conversation_id

    // If starting a new conversation from property card / enquiry
    if (!conversationId) {
      if (!property_id || !recipient_id) {
        return NextResponse.json({ error: 'Property ID and recipient ID required for new conversation' }, { status: 400 })
      }

      // Check if conversation already exists between these users for this property
      const { data: existingConv } = await supabase
        .from('conversations')
        .select('id')
        .eq('property_id', property_id)
        .or(`and(customer_id.eq.${senderId},owner_id.eq.${recipient_id}),and(customer_id.eq.${recipient_id},owner_id.eq.${senderId})`)
        .maybeSingle()

      if (existingConv) {
        conversationId = existingConv.id
      } else {
        const isSenderOwner = authResult.context.profile.role === 'owner'
        const customerId = isSenderOwner ? recipient_id : senderId
        const ownerId = isSenderOwner ? senderId : recipient_id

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
      }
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
    if (recipient_id) {
      await supabase.from('notifications').insert({
        user_id: recipient_id,
        title: 'New Message',
        message: `${authResult.context.profile.full_name}: ${content.trim().slice(0, 80)}...`,
        link: authResult.context.profile.role === 'owner' ? '/customer?tab=messages' : '/owner?tab=messages',
        type: 'new_message',
      })
    }

    return NextResponse.json({ success: true, message: newMessage, conversation_id: conversationId })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Message sending failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
