import { NextRequest, NextResponse, after } from 'next/server'
import { createClient as createServiceSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { requireAuth } from '@/lib/security/authGuard.ts'
import { enquirySchema } from '@/lib/validation/schemas.ts'

export async function GET() {
  try {
    const authResult = await requireAuth()
    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const supabase = await createClient()
    const userId = authResult.context.user.id
    const role = authResult.context.profile.role

    let query = supabase
      .from('inquiries')
      .select('*, properties(id, title, city, price, listing_type)')
      .order('created_at', { ascending: false })
      .limit(100)

    if (role === 'owner') {
      query = query.eq('recipient_id', userId)
    } else if (role === 'customer') {
      query = query.eq('sender_id', userId)
    }

    const { data, error } = await query
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, inquiries: data || [] })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to load inquiries'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid inquiry payload' }, { status: 400 })
    }

    const propertyId = typeof body.property_id === 'string' ? body.property_id : ''
    if (!propertyId) {
      return NextResponse.json({ error: 'Property ID is required' }, { status: 400 })
    }

    const supabase = await createClient()

    // Run auth verification and published property lookup concurrently
    const [authResult, propRes] = await Promise.all([
      requireAuth(['customer', 'owner', 'admin']),
      supabase
        .from('properties')
        .select('id, owner_id, title, status')
        .eq('id', propertyId)
        .maybeSingle(),
    ])

    if (!authResult.success) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const senderId = authResult.context.user.id
    const { data: prop, error: propErr } = propRes

    if (propErr || !prop || prop.status !== 'published') {
      return NextResponse.json(
        { error: 'Inquiries can only be submitted for published properties.' },
        { status: 404 }
      )
    }

    if (prop.owner_id === senderId) {
      return NextResponse.json(
        { error: 'You cannot submit an inquiry on your own property.' },
        { status: 400 }
      )
    }

    const validation = enquirySchema.safeParse({
      property_id: prop.id,
      recipient_id: prop.owner_id,
      message: body.message,
      contact_phone: body.contact_phone || '',
    })

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid inquiry details', details: validation.error.format() },
        { status: 400 }
      )
    }

    const { data: inquiry, error: insertErr } = await supabase
      .from('inquiries')
      .insert({
        property_id: prop.id,
        sender_id: senderId,
        recipient_id: prop.owner_id,
        message: validation.data.message,
        contact_phone: validation.data.contact_phone || '',
        status: 'unread',
      })
      .select()
      .single()

    if (insertErr) {
      return NextResponse.json({ error: insertErr.message }, { status: 500 })
    }

    // Notify property owner non-blocking after response flush via Next.js after() (cookie-free service client)
    const senderName = authResult.context.profile.full_name || 'A customer'
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
    if (supabaseUrl && serviceKey) {
      after(async () => {
        try {
          const adminClient = createServiceSupabaseClient(supabaseUrl, serviceKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
          await adminClient.from('notifications').insert({
            user_id: prop.owner_id,
            title: 'New Property Inquiry',
            message: `${senderName} sent an inquiry regarding "${prop.title}".`,
            link: '/owner?tab=inquiries',
            type: 'inquiry',
          })
        } catch {
          // Non-fatal background notification error
        }
      })
    }

    return NextResponse.json({ success: true, inquiry }, { status: 201 })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to submit inquiry'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
