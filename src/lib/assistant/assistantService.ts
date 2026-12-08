import { SupabaseClient } from '@supabase/supabase-js'
import {
  extractRequirementsFromQuery,
  mergeRequirements,
  type ExtractedPropertyRequirement,
} from '../search/nlRequirementExtractor.ts'
import {
  fetchAllEligiblePublishedProperties,
  evaluateAndClassifyMatches,
  type UnifiedPropertyItem,
  type RankedPropertyMatch,
} from '../search/propertySearchService.ts'
import { matchAppKnowledge } from './appKnowledge.ts'

export type AssistantRole = 'guest' | 'customer' | 'owner' | 'admin'

export interface AssistantUserContext {
  userId: string | null
  role: AssistantRole
  fullName?: string | null
}

export interface AssistantPropertyCard {
  id: string
  title: string
  category: string
  sub_category: string
  listing_type: string
  price: number
  city: string
  locality: string
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  furnishing: string | null
  parking: string | null
  image_url: string
  is_demo: boolean
  verification_stage: string
  tier: 'exact' | 'strong' | 'alternative' | 'catalog'
  score?: number
  reason: string
  differences?: string[]
}

export interface AssistantResponsePayload {
  reply: string
  sourceCategory: 'Database Property Search' | 'Role Account Data' | 'Application Guidance' | 'Real-Estate Concepts' | 'Security Policy'
  intent: string
  properties: AssistantPropertyCard[]
  alternatives: AssistantPropertyCard[]
  extractedRequirements: ExtractedPropertyRequirement | null
  nextSearchContext: ExtractedPropertyRequirement | null
}

function toCard(match: RankedPropertyMatch): AssistantPropertyCard {
  const p = match.property
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    sub_category: p.sub_category,
    listing_type: p.listing_type,
    price: p.price,
    city: p.city,
    locality: p.locality,
    bedrooms: p.bedrooms,
    bathrooms: p.bathrooms,
    area_sqft: p.area_sqft,
    furnishing: p.furnishing,
    parking: p.parking,
    image_url: p.image_url,
    is_demo: p.is_demo,
    verification_stage: p.verification_stage,
    tier: match.tier,
    score: match.score,
    reason: match.explanation,
    differences: match.differences.slice(0, 3),
  }
}

function formatInr(amount: number, tx?: string): string {
  const base =
    amount >= 10000000
      ? `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`
      : amount >= 100000
      ? `₹${(amount / 100000).toFixed(2).replace(/\.00$/, '')} L`
      : `₹${Math.round(amount).toLocaleString('en-IN')}`
  if (tx === 'rent') return `${base}/mo`
  if (tx === 'lease') return `${base}/yr`
  return base
}

function isPropertyDiscoveryQuestion(message: string): boolean {
  const lower = message.toLowerCase()
  return /\b(find|search|show|list|looking\s+for|want|need|do\s+you\s+have|any|available|properties|property|house|villa|apartment|flat|plot|land|shop|office|warehouse|showroom|farmhouse|studio|pg|bhk|bedroom|rent|buy|sale|lease|budget|below|under|within|crore|lakh|parking|garden|compare|chennai|madurai|coimbatore|ooty|sivakasi|virudhunagar|trichy|salem|bengaluru|bangalore|kochi|hyderabad|thiruvananthapuram)\b/.test(
    lower
  )
}

export async function generateAssistantResponse(
  ctx: AssistantUserContext,
  rawMessage: string,
  previousSearchContext: ExtractedPropertyRequirement | null,
  supabase: SupabaseClient | null,
  adminClient: SupabaseClient | null
): Promise<AssistantResponsePayload> {
  const message = (rawMessage || '').trim()
  const lower = message.toLowerCase()

  // 1. Strict Role & Security Boundary Enforcement
  if (
    /\b(other\s+owners?|another\s+owners?|other\s+customers?|another\s+customers?|all\s+users|all\s+customers?|all\s+owners?|passwords?|service\s*role|private\s+documents?|ownership[\s_-]+documents?|secret\s+keys?|bypass\s+rls|unpublished\s+drafts?\s+of|customer\s+phones?|customer\s+emails?|owner\s+emails?|owner\s+phones?|phone\s+numbers?\s+of|emails?\s+of)\b/i.test(
      lower
    ) &&
    !(ctx.role === 'admin' && /\b(users|pending|reports|moderation)\b/i.test(lower))
  ) {
    return {
      reply:
        'For security and privacy, I cannot access private ownership documents, unpublished listings belonging to other owners, another user’s messages, or server credentials. Customers can view published listings, Owners can manage their own listings and received inquiries, and Admins can review permitted moderation records.',
      sourceCategory: 'Security Policy',
      intent: 'security_refusal',
      properties: [],
      alternatives: [],
      extractedRequirements: null,
      nextSearchContext: previousSearchContext,
    }
  }

  // Admin-only system request asked by non-admin
  if (
    ctx.role !== 'admin' &&
    /\b(admin\s+dashboard|audit\s+logs?|all\s+customer\s+profiles|suspend\s+user|moderation\s+queue)\b/i.test(lower)
  ) {
    return {
      reply:
        'Administrative moderation, audit logs, and user management are restricted strictly to authenticated **Administrator** accounts. Please let me know if you need help browsing published properties or managing your own account.',
      sourceCategory: 'Security Policy',
      intent: 'admin_restricted',
      properties: [],
      alternatives: [],
      extractedRequirements: null,
      nextSearchContext: previousSearchContext,
    }
  }

  // 2. Role-specific personal / operational queries (strictly scoped to authenticated userId)
  if (ctx.role === 'owner' && ctx.userId && supabase) {
    if (/\b(my\s+(?:listed\s+)?propert(?:y|ies)|my\s+listings?|my\s+portfolio|status\s+of\s+my)\b/i.test(lower)) {
      const { data: ownProps } = await supabase
        .from('properties')
        .select('id, title, category, sub_category, listing_type, price, city, locality, status, verification_stage, is_demo')
        .eq('owner_id', ctx.userId)
        .order('created_at', { ascending: false })
        .limit(20)

      const list = ownProps || []
      if (list.length === 0) {
        return {
          reply:
            'You have **0 listings** in your Owner portfolio yet. Visit **Create Listing** (`/owner/create-listing`) to add photos, videos, and optional private deeds, then save as draft or publish live.',
          sourceCategory: 'Role Account Data',
          intent: 'owner_portfolio',
          properties: [],
          alternatives: [],
          extractedRequirements: null,
          nextSearchContext: previousSearchContext,
        }
      }

      const statusSummary = list
        .slice(0, 8)
        .map((p: any) => `- **${p.title}** (${p.city}) — \`${p.status}\` • ${formatInr(Number(p.price), p.listing_type)}`)
        .join('\n')

      return {
        reply: `You currently own **${list.length}** property listing(s):\n${statusSummary}\n\nOpen **My Properties** in your Owner Dashboard to edit details, toggle public offer transparency, pause/publish, or manage visit slots.`,
        sourceCategory: 'Role Account Data',
        intent: 'owner_portfolio',
        properties: [],
        alternatives: [],
        extractedRequirements: null,
        nextSearchContext: previousSearchContext,
      }
    }

    if (/\b(inquir(?:y|ies)|notifications?|visit\s+requests?|offers?)\b/i.test(lower) && /\b(my|received|pending|any|do\s+i\s+have)\b/i.test(lower)) {
      const [{ count: inqCount }, { count: visitCount }, { count: unreadNotif }] = await Promise.all([
        supabase.from('inquiries').select('*', { count: 'exact', head: true }).eq('recipient_id', ctx.userId),
        supabase.from('visit_bookings').select('*', { count: 'exact', head: true }).eq('owner_id', ctx.userId),
        supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', ctx.userId)
          .eq('is_read', false),
      ])

      return {
        reply: `Here is your private Owner activity summary:\n- **Received Inquiries:** ${inqCount || 0}\n- **Visit Requests:** ${visitCount || 0}\n- **Unread Notifications:** ${unreadNotif || 0}\n\nYou can manage all of these directly from the tabs in your **Owner Dashboard** (/owner).`,
        sourceCategory: 'Role Account Data',
        intent: 'owner_activity',
        properties: [],
        alternatives: [],
        extractedRequirements: null,
        nextSearchContext: previousSearchContext,
      }
    }
  }

  if (ctx.role === 'customer' && ctx.userId && supabase) {
    if (/\b(my\s+fav(?:orites?|s)?|my\s+saved|saved\s+propert(?:y|ies)|my\s+visits?|my\s+inquir(?:y|ies)|my\s+offers?|my\s+requirements?)\b/i.test(lower)) {
      const [{ count: favCount }, { count: visitCount }, { count: inqCount }, { count: reqCount }] =
        await Promise.all([
          supabase.from('saved_properties').select('*', { count: 'exact', head: true }).eq('user_id', ctx.userId),
          supabase.from('visit_bookings').select('*', { count: 'exact', head: true }).eq('customer_id', ctx.userId),
          supabase.from('inquiries').select('*', { count: 'exact', head: true }).eq('sender_id', ctx.userId),
          supabase.from('property_requirements').select('*', { count: 'exact', head: true }).eq('customer_id', ctx.userId),
        ])

      return {
        reply: `Your Customer account summary:\n- **Saved Properties:** ${favCount || 0}\n- **Saved Requirements:** ${reqCount || 0}\n- **Submitted Inquiries:** ${inqCount || 0}\n- **Scheduled Visits:** ${visitCount || 0}\n\nYou can view and manage each section in your **Customer Dashboard** (/customer).`,
        sourceCategory: 'Role Account Data',
        intent: 'customer_activity',
        properties: [],
        alternatives: [],
        extractedRequirements: null,
        nextSearchContext: previousSearchContext,
      }
    }
  }

  if (ctx.role === 'admin' && ctx.userId && adminClient) {
    if (/\b(summary|overview|stats|pending|moderation|reports|how\s+many\s+listing|users)\b/i.test(lower)) {
      const [
        { count: totalProps },
        { count: publishedProps },
        { count: pendingReview },
        { count: pendingReports },
        { count: totalUsers },
      ] = await Promise.all([
        adminClient.from('properties').select('*', { count: 'exact', head: true }),
        adminClient.from('properties').select('*', { count: 'exact', head: true }).eq('status', 'published'),
        adminClient
          .from('properties')
          .select('*', { count: 'exact', head: true })
          .in('verification_stage', ['identity_checked', 'evidence_submitted']),
        adminClient
          .from('property_reports')
          .select('*', { count: 'exact', head: true })
          .eq('status', 'pending'),
        adminClient.from('profiles').select('*', { count: 'exact', head: true }),
      ])

      return {
        reply: `**System Operations Summary (Admin):**\n- **Total Users:** ${totalUsers || 0}\n- **Published Properties:** ${publishedProps || 0} / ${totalProps || 0}\n- **Awaiting Verification Review:** ${pendingReview || 0}\n- **Pending Listing Reports:** ${pendingReports || 0}\n\nOpen the **Admin Dashboard** (/admin) tabs to inspect evidence documents, moderate reports, or audit system logs.`,
        sourceCategory: 'Role Account Data',
        intent: 'admin_summary',
        properties: [],
        alternatives: [],
        extractedRequirements: null,
        nextSearchContext: previousSearchContext,
      }
    }
  }

  // 3. Explicit Application Guidance / Real-Estate Concepts (when not primarily a property search)
  const knowledgeHit = matchAppKnowledge(message, ctx.role)
  if (knowledgeHit && !/\b(find|search|show\s+me|do\s+you\s+have|below|under|crore|lakh|bhk)\b/i.test(lower)) {
    return {
      reply: `### ${knowledgeHit.title}\n${knowledgeHit.answer}`,
      sourceCategory: knowledgeHit.sourceCategory,
      intent: `knowledge_${knowledgeHit.id}`,
      properties: [],
      alternatives: [],
      extractedRequirements: null,
      nextSearchContext: previousSearchContext,
    }
  }

  // 4. Compare Properties Request
  if (/\bcompare\b/i.test(lower)) {
    const allPublished = await fetchAllEligiblePublishedProperties(500)
    const searchReq = previousSearchContext || extractRequirementsFromQuery(message)
    const ranked = evaluateAndClassifyMatches(allPublished, searchReq)
    const pool = [...ranked.exactMatches, ...ranked.strongMatches, ...ranked.relatedAlternatives].slice(0, 3)

    if (pool.length < 2) {
      return {
        reply:
          'I need at least 2 matching published listings to compare side-by-side. Try searching for a category or city first (for example: *"Show apartments in Chennai"*), or use **+ Compare** on any property card.',
        sourceCategory: 'Database Property Search',
        intent: 'compare_insufficient',
        properties: pool.map(toCard),
        alternatives: [],
        extractedRequirements: searchReq,
        nextSearchContext: searchReq,
      }
    }

    const lines = pool.map((m, idx) => {
      const p = m.property
      const specs = [
        p.bedrooms ? `${p.bedrooms} BHK` : null,
        p.area_sqft ? `${p.area_sqft} sq.ft` : null,
        p.furnishing || null,
        p.parking || null,
      ]
        .filter(Boolean)
        .join(', ')
      return `${idx + 1}. **${p.title}** (${p.sub_category || p.category} • ${p.listing_type.toUpperCase()}) — **${formatInr(p.price, p.listing_type)}** in ${p.locality ? `${p.locality}, ` : ''}${p.city}${specs ? ` • ${specs}` : ''}`
    })

    return {
      reply: `Here is a grounded comparison of the top ${pool.length} matching properties:\n${lines.join('\n')}\n\nYou can also add up to 4 listings to **+ Compare** on Explore or Customer Dashboard for full attribute comparison.`,
      sourceCategory: 'Database Property Search',
      intent: 'compare_properties',
      properties: pool.map(toCard),
      alternatives: [],
      extractedRequirements: searchReq,
      nextSearchContext: searchReq,
    }
  }

  // 5. Property Search / Follow-Up Refinement / Catalog Inquiry
  if (
    isPropertyDiscoveryQuestion(message) ||
    previousSearchContext !== null ||
    /\b(how\s+many|count|all\s+listings|available)\b/i.test(lower)
  ) {
    const allPublished: UnifiedPropertyItem[] = await fetchAllEligiblePublishedProperties(500)

    if (/\b(how\s+many\s+propert|total\s+propert|list\s+all|show\s+all\s+published)\b/i.test(lower)) {
      const topCards: AssistantPropertyCard[] = allPublished.slice(0, 6).map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        sub_category: p.sub_category,
        listing_type: p.listing_type,
        price: p.price,
        city: p.city,
        locality: p.locality,
        bedrooms: p.bedrooms,
        bathrooms: p.bathrooms,
        area_sqft: p.area_sqft,
        furnishing: p.furnishing,
        parking: p.parking,
        image_url: p.image_url,
        is_demo: p.is_demo,
        verification_stage: p.verification_stage,
        tier: 'catalog',
        reason: `Published ${p.sub_category || p.category} in ${p.city}`,
      }))

      return {
        reply: `PropNexa currently has **${allPublished.length} published properties** available for discovery. Here are the newest listings—ask me about any city, budget, category, or amenity to filter them!`,
        sourceCategory: 'Database Property Search',
        intent: 'catalog_summary',
        properties: topCards,
        alternatives: [],
        extractedRequirements: null,
        nextSearchContext: null,
      }
    }

    const req = mergeRequirements(previousSearchContext, message)
    if (req.needsCategoryClarification) {
      return {
        reply:
          'To make sure I only show relevant listings, which **property category** are you looking for — **Independent House**, **Apartment**, **Villa**, **Residential Plot**, **Commercial Land**, **Commercial Shop**, **Office Space**, **Farmhouse**, or **Warehouse**?',
        sourceCategory: 'Database Property Search',
        intent: 'category_clarification',
        properties: [],
        alternatives: [],
        extractedRequirements: req,
        nextSearchContext: req,
      }
    }

    const tiered = evaluateAndClassifyMatches(allPublished, req)
    const primaryCards = [...tiered.exactMatches, ...tiered.strongMatches].slice(0, 6).map(toCard)
    const altCards = tiered.relatedAlternatives.slice(0, 4).map(toCard)

    if (primaryCards.length > 0) {
      const summaryBits: string[] = []
      if (req.bedrooms) summaryBits.push(`${req.bedrooms} BHK`)
      if (req.property_type) summaryBits.push(req.property_type)
      else if (req.category) summaryBits.push(req.category)
      if (req.transaction_type) summaryBits.push(`for ${req.transaction_type}`)
      if (req.city) summaryBits.push(`in ${req.city}`)
      if (req.max_budget !== undefined) summaryBits.push(`within ${formatInr(req.max_budget, req.transaction_type)}`)
      if (req.amenities.length > 0) summaryBits.push(`with ${req.amenities.join(', ')}`)

      const exactCount = tiered.exactMatches.length
      const strongCount = tiered.strongMatches.length
      const intro =
        exactCount > 0
          ? `Found **${exactCount} exact match${exactCount === 1 ? '' : 'es'}**${strongCount > 0 ? ` and **${strongCount} strong match${strongCount === 1 ? '' : 'es'}**` : ''} for ${summaryBits.join(' ') || 'your search'}:`
          : `No exact matches matched every constraint, so I am showing **${strongCount} close match${strongCount === 1 ? '' : 'es'}** within the same property category (${req.property_type || req.category || 'requested type'}):`

      const clarify =
        req.missingHints.length > 0 && exactCount + strongCount > 6
          ? `\n\n*Tip: Share your preferred ${req.missingHints.join(' or ')} to narrow these results further.*`
          : ''

      return {
        reply: `${intro}${clarify}`,
        sourceCategory: 'Database Property Search',
        intent: 'property_search',
        properties: primaryCards,
        alternatives: [],
        extractedRequirements: req,
        nextSearchContext: req,
      }
    }

    // Only surface same-category alternatives after user explicitly agrees to see alternatives
    if (req.includeAlternativesRequested && altCards.length > 0) {
      return {
        reply: `Here ${altCards.length === 1 ? 'is 1 related alternative' : `are ${altCards.length} related alternatives`} within the same **${req.property_type || req.category || 'requested'}** category, with key differences highlighted:`,
        sourceCategory: 'Database Property Search',
        intent: 'property_alternatives_opt_in',
        properties: [],
        alternatives: altCards,
        extractedRequirements: req,
        nextSearchContext: req,
      }
    }

    // Honest no-match response (never mixes unrelated categories or shows alternatives unasked)
    const altPrompt =
      altCards.length > 0
        ? ` We found ${altCards.length} related **${req.property_type || req.category || 'same-category'}** alternative(s) in nearby areas or higher budgets—type **"Yes, show alternatives"** or click below if you would like to view them.`
        : ' You can widen your city or budget range, or open **Explore** to browse all published listings.'

    return {
      reply: `${tiered.noExactMatchMessage || "Currently, we don't have an exact matching property for your criteria."}${altPrompt}`,
      sourceCategory: 'Database Property Search',
      intent: 'property_no_exact_match',
      properties: [],
      alternatives: [],
      extractedRequirements: req,
      nextSearchContext: req,
    }
  }

  // 6. General Greeting / Fallback Role Help
  const roleTips =
    ctx.role === 'owner'
      ? 'As a **Property Owner**, ask me how to create/publish listings, understand statuses (`draft`, `published`, `paused`), inspect inquiries, or schedule property visits.'
      : ctx.role === 'admin'
      ? 'As an **Administrator**, ask me for live moderation/report counts or how evidence review and user moderation workflows operate.'
      : 'Ask me to search properties in plain English (e.g., *"3-bedroom villa in Ooty below 1 crore with parking and garden"* or *"commercial shop for rent in Madurai below ₹20,000"*), compare options, or explain how PropNexa works.'

  return {
    reply: `Hello${ctx.fullName ? ` ${ctx.fullName}` : ''}! I am the **PropNexa AI Assistant**, connected directly to PropNexa’s live property database and platform workflows.\n\n${roleTips}`,
    sourceCategory: 'Application Guidance',
    intent: 'greeting_help',
    properties: [],
    alternatives: [],
    extractedRequirements: null,
    nextSearchContext: previousSearchContext,
  }
}
