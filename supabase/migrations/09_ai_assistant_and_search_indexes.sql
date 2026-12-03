-- ============================================================================
-- PropNexa Migration 09: AI Assistant Tables & Search Performance Indexes
-- Safe, additive, idempotent migration (preserves all existing data/tables).
-- ============================================================================

-- 1. APPLICATION-WIDE AI ASSISTANT CONVERSATIONS & MESSAGES
CREATE TABLE IF NOT EXISTS public.assistant_conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('customer', 'owner', 'admin')),
    title TEXT NOT NULL DEFAULT 'PropNexa AI Assistant',
    search_context JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.assistant_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES public.assistant_conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    sender TEXT NOT NULL CHECK (sender IN ('user', 'assistant')),
    content TEXT NOT NULL,
    matched_properties JSONB NOT NULL DEFAULT '[]'::jsonb,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.assistant_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistant_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own assistant conversations" ON public.assistant_conversations;
CREATE POLICY "Users manage own assistant conversations"
    ON public.assistant_conversations
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users manage own assistant messages" ON public.assistant_messages;
CREATE POLICY "Users manage own assistant messages"
    ON public.assistant_messages
    FOR ALL
    TO authenticated
    USING (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1 FROM public.assistant_conversations c
            WHERE c.id = assistant_messages.conversation_id
              AND c.user_id = auth.uid()
        )
    )
    WITH CHECK (
        auth.uid() = user_id
        AND EXISTS (
            SELECT 1 FROM public.assistant_conversations c
            WHERE c.id = assistant_messages.conversation_id
              AND c.user_id = auth.uid()
        )
    );

-- 2. COMPOSITE & PARTIAL INDEXES FOR SUB-SECOND SEARCH & DASHBOARD QUERIES
CREATE INDEX IF NOT EXISTS idx_properties_published_newest
    ON public.properties (created_at DESC, id ASC)
    WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_properties_published_search
    ON public.properties (listing_type, category, price)
    WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_properties_demo_status
    ON public.properties (is_demo, status);

CREATE INDEX IF NOT EXISTS idx_properties_amenities_gin
    ON public.properties USING GIN (amenities);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created
    ON public.notifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_saved_properties_user_created
    ON public.saved_properties (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_inquiries_sender
    ON public.inquiries (sender_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_assistant_conv_user
    ON public.assistant_conversations (user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_assistant_msg_conv
    ON public.assistant_messages (conversation_id, created_at ASC);
