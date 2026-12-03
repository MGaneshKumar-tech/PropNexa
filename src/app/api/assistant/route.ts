import { cookies } from 'next/headers'
import { NextRequest, NextResponse, after } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { fetchOwnProfile } from '@/lib/security/profileAccess.ts'
import {
  generateAssistantResponse,
  type AssistantRole,
  type AssistantUserContext,
} from '@/lib/assistant/assistantService.ts'
import type { ExtractedPropertyRequirement } from '@/lib/search/nlRequirementExtractor.ts'

let assistantTablesMissingUntilMs = 0

function isMissingTableError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false
  const msg = err.message || ''
  return err.code === 'PGRST205' || err.code === '42P01' || /Could not find the table/i.test(msg)
}

function shouldSkipAssistantPersistence(): boolean {
  return Date.now() < assistantTablesMissingUntilMs
}

function markAssistantTablesMissing(): void {
  assistantTablesMissingUntilMs = Date.now() + 60_000
}

async function resolveOptionalUser(): Promise<{
  ctx: AssistantUserContext
  supabase: Awaited<ReturnType<typeof createClient>> | null
}> {
  try {
    const cookieStore = await cookies()
    const hasAuthCookie = cookieStore.getAll().some((c) => c.name.includes('auth-token'))
    if (!hasAuthCookie) {
      return { ctx: { userId: null, role: 'guest' }, supabase: null }
    }

    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { ctx: { userId: null, role: 'guest' }, supabase: null }
    }

    const profile = await fetchOwnProfile(supabase, user.id)
    const role: AssistantRole =
      profile?.role === 'admin'
        ? 'admin'
        : profile?.role === 'owner'
        ? 'owner'
        : 'customer'

    return {
      ctx: {
        userId: user.id,
        role,
        fullName: profile?.full_name || null,
      },
      supabase,
    }
  } catch {
    return { ctx: { userId: null, role: 'guest' }, supabase: null }
  }
}

export async function GET() {
  try {
    const { ctx, supabase } = await resolveOptionalUser()
    if (!ctx.userId || !supabase || shouldSkipAssistantPersistence()) {
      return NextResponse.json({
        success: true,
        authenticated: Boolean(ctx.userId),
        role: ctx.role,
        conversationId: null,
        searchContext: null,
        messages: [],
      })
    }

    const { data: conv, error: convErr } = await supabase
      .from('assistant_conversations')
      .select('id, search_context, updated_at')
      .eq('user_id', ctx.userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (isMissingTableError(convErr)) {
      markAssistantTablesMissing()
    }

    if (convErr || !conv) {
      return NextResponse.json({
        success: true,
        authenticated: true,
        role: ctx.role,
        conversationId: null,
        searchContext: null,
        messages: [],
      })
    }

    const { data: messages } = await supabase
      .from('assistant_messages')
      .select('id, sender, content, matched_properties, metadata, created_at')
      .eq('conversation_id', conv.id)
      .eq('user_id', ctx.userId)
      .order('created_at', { ascending: true })
      .limit(50)

    return NextResponse.json({
      success: true,
      authenticated: true,
      role: ctx.role,
      conversationId: conv.id,
      searchContext: conv.search_context || null,
      messages: messages || [],
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed loading assistant history'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const message = typeof body?.message === 'string' ? body.message.trim() : ''
    const conversationIdInput = typeof body?.conversation_id === 'string' ? body.conversation_id : null
    const clientContext =
      body?.search_context && typeof body.search_context === 'object'
        ? (body.search_context as ExtractedPropertyRequirement)
        : null

    if (!message || message.length > 1000) {
      return NextResponse.json(
        { error: 'Please enter a question between 1 and 1000 characters.' },
        { status: 400 }
      )
    }

    const { ctx, supabase } = await resolveOptionalUser()
    let adminClient = null
    if (ctx.role === 'admin') {
      try {
        adminClient = await createAdminClient()
      } catch {
        adminClient = null
      }
    }

    let activeConvId: string | null = null
    let effectiveSearchContext: ExtractedPropertyRequirement | null = clientContext
    let tablesUnavailable = shouldSkipAssistantPersistence()

    if (ctx.userId && supabase && !tablesUnavailable) {
      if (conversationIdInput) {
        const { data: ownedConv, error: ownedErr } = await supabase
          .from('assistant_conversations')
          .select('id, search_context')
          .eq('id', conversationIdInput)
          .eq('user_id', ctx.userId)
          .maybeSingle()

        if (isMissingTableError(ownedErr)) {
          tablesUnavailable = true
          markAssistantTablesMissing()
        } else if (!ownedConv) {
          return NextResponse.json(
            { error: 'Forbidden: Conversation not found or belongs to another user.' },
            { status: 403 }
          )
        } else {
          activeConvId = ownedConv.id
          if (!effectiveSearchContext && ownedConv.search_context && Object.keys(ownedConv.search_context).length > 0) {
            effectiveSearchContext = ownedConv.search_context as ExtractedPropertyRequirement
          }
        }
      } else {
        const { data: latestConv, error: latestErr } = await supabase
          .from('assistant_conversations')
          .select('id, search_context')
          .eq('user_id', ctx.userId)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle()

        if (isMissingTableError(latestErr)) {
          tablesUnavailable = true
          markAssistantTablesMissing()
        } else if (latestConv) {
          activeConvId = latestConv.id
          if (!effectiveSearchContext && latestConv.search_context && Object.keys(latestConv.search_context).length > 0) {
            effectiveSearchContext = latestConv.search_context as ExtractedPropertyRequirement
          }
        }
      }
    }

    const result = await generateAssistantResponse(
      ctx,
      message,
      effectiveSearchContext,
      supabase,
      adminClient
    )

    // Persist authenticated user's assistant turn cleanly (skip immediately if Migration 09 pending; non-blocking message log via after())
    if (ctx.userId && supabase && !tablesUnavailable) {
      try {
        if (!activeConvId) {
          const { data: createdConv, error: createErr } = await supabase
            .from('assistant_conversations')
            .insert({
              user_id: ctx.userId,
              role: ctx.role === 'guest' ? 'customer' : ctx.role,
              title: message.slice(0, 60),
              search_context: result.nextSearchContext || {},
            })
            .select('id')
            .single()

          if (isMissingTableError(createErr)) {
            markAssistantTablesMissing()
          } else {
            activeConvId = createdConv?.id || null
          }
        }

        const convIdToPersist = activeConvId
        const userIdToPersist = ctx.userId
        const supabaseForAfter = supabase
        if (convIdToPersist) {
          after(async () => {
            try {
              await Promise.all([
                supabaseForAfter
                  .from('assistant_conversations')
                  .update({
                    search_context: result.nextSearchContext || {},
                    updated_at: new Date().toISOString(),
                  })
                  .eq('id', convIdToPersist)
                  .eq('user_id', userIdToPersist),
                supabaseForAfter.from('assistant_messages').insert([
                  {
                    conversation_id: convIdToPersist,
                    user_id: userIdToPersist,
                    sender: 'user',
                    content: message,
                    matched_properties: [],
                    metadata: {},
                  },
                  {
                    conversation_id: convIdToPersist,
                    user_id: userIdToPersist,
                    sender: 'assistant',
                    content: result.reply,
                    matched_properties: [...result.properties, ...result.alternatives],
                    metadata: {
                      sourceCategory: result.sourceCategory,
                      intent: result.intent,
                      hasAlternatives: result.alternatives.length > 0,
                    },
                  },
                ]),
              ])
            } catch {
              // Non-blocking background persistence
            }
          })
        }
      } catch {
        // Non-blocking persistence fallback
      }
    }

    return NextResponse.json({
      success: true,
      role: ctx.role,
      conversationId: activeConvId,
      ...result,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Assistant request failed'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { ctx, supabase } = await resolveOptionalUser()
    if (!ctx.userId || !supabase) {
      return NextResponse.json({ success: true })
    }

    const { searchParams } = new URL(request.url)
    const convId = searchParams.get('conversation_id')

    if (convId) {
      const { data: conv } = await supabase
        .from('assistant_conversations')
        .select('id')
        .eq('id', convId)
        .eq('user_id', ctx.userId)
        .maybeSingle()

      if (!conv) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      await supabase
        .from('assistant_conversations')
        .delete()
        .eq('id', convId)
        .eq('user_id', ctx.userId)
    } else {
      await supabase
        .from('assistant_conversations')
        .delete()
        .eq('user_id', ctx.userId)
    }

    return NextResponse.json({ success: true })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed clearing assistant history'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
