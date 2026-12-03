export interface AppKnowledgeEntry {
  id: string
  roles: Array<'guest' | 'customer' | 'owner' | 'admin'>
  patterns: RegExp[]
  title: string
  sourceCategory: 'Application Guidance' | 'Real-Estate Concepts'
  answer: string
}

export const PROPNEXA_KNOWLEDGE: AppKnowledgeEntry[] = [
  {
    id: 'sale_rent_lease',
    roles: ['guest', 'customer', 'owner', 'admin'],
    patterns: [/\b(difference|explain|what\s+is|meaning)\b.*\b(sale|rent|lease|buy)\b/i, /\b(sale|rent|lease)\b.*\b(difference|compare|vs)\b/i],
    title: 'Sale vs. Rent vs. Lease in PropNexa',
    sourceCategory: 'Real-Estate Concepts',
    answer:
      '**Sale (Buy):** Full ownership transfer for a one-time total purchase price. **Rent:** Short- or medium-term tenancy billed monthly with a refundable security deposit. **Lease:** Long-term commercial, industrial, or institutional agreement typically structured on an annual/multi-year basis with defined lease duration.',
  },
  {
    id: 'find_ideal_property',
    roles: ['guest', 'customer', 'owner', 'admin'],
    patterns: [/\bfind\s+my\s+ideal\s+property\b/i, /\bhow\s+does\s+.*(recommendation|matching|mcdm|wsm|wizard)\s+work/i],
    title: 'How Find My Ideal Property & MCDM Matching Work',
    sourceCategory: 'Application Guidance',
    answer:
      'Open **Explore → Find My Ideal Property** (or the **Find My Ideal Property** tab in the Customer Dashboard). You can either type natural requirements (for example: *"3-bedroom villa in Ooty below 1 crore with parking and garden"*) or use the 6-step guided wizard. PropNexa evaluates published real and demo listings using Weighted Sum Model (WSM) scoring across location, budget, property type, bedrooms, and amenities—strictly separating **Exact Matches**, **Strong Matches**, and **Related Alternatives**, and never treating missing attributes as confirmed matches.',
  },
  {
    id: 'favorites_compare_inquiries_visits',
    roles: ['guest', 'customer'],
    patterns: [/\b(how\s+to|help|explain)\b.*\b(favou?rite|save|compare|inquir|visit|schedule|slot|offer)\b/i, /\b(3[\s-]*hour|three[\s-]*hour|conflict)\b/i],
    title: 'Favourites, Comparison, Inquiries, Offers & Visit Scheduling',
    sourceCategory: 'Application Guidance',
    answer:
      'On any listing card or `/property/[id]` detail page:\n- **Favourites:** Click the heart icon to save or remove properties in **Saved Properties**.\n- **Compare:** Select up to 4 listings using **+ Compare** to compare price, specs, and amenities side-by-side.\n- **Send Inquiry:** Use **Send Inquiry** on a property detail page to send a formal contact message to the property owner; track submitted inquiries in your Customer Dashboard.\n- **Schedule Visit:** Pick an owner-published slot or choose a date/time. PropNexa enforces an interval overlap check plus a **3-hour owner scheduling buffer** across an owner’s listings.\n- **Make an Offer:** Submit a structured offer/counteroffer and control anonymous offer transparency consent.',
  },
  {
    id: 'owner_create_publish_edit',
    roles: ['owner', 'admin'],
    patterns: [/\b(how\s+to|create|publish|edit|delete|status|draft|under_review|paused|video|photo)\b/i],
    title: 'Creating, Publishing, Editing & Managing Owner Listings',
    sourceCategory: 'Application Guidance',
    answer:
      'From the **Owner Dashboard (`/owner`)**:\n- **Create & Publish:** Click **Create Listing (`/owner/create-listing`)**, fill required details, optionally upload multiple photos (up to 25 MB, pick a cover photo), walkthrough videos (MP4/WEBM/MOV), and private title deeds, then choose **Save as Draft** (private to you) or **Publish Listing** (immediately visible in Customer Discovery & Explore).\n- **Edit / Lifecycle:** Use **Edit Listing** to update details or change media, or use **Pause / Publish / Reactivate / Mark Rented / Mark Sold / Delete** directly on your listing card.\n- **Listing Statuses:** `draft` and `under_review` stay hidden from customers; `published` is live in public discovery; `paused` temporarily hides the listing; `rented` / `sold` / `leased` close completed deals.',
  },
  {
    id: 'ocr_documents',
    roles: ['guest', 'customer', 'owner', 'admin'],
    patterns: [/\b(ocr|document|deed|patta|ec|authenticity|verification|verify)\b/i],
    title: 'Document Upload, OCR Extraction & Verification Stages',
    sourceCategory: 'Application Guidance',
    answer:
      'Owners can upload ownership documents (Sale Deed, Patta, Tax Receipt, EC) into the **private `ownership-documents` bucket**—never exposed to customers. PropNexa OCR extracts text fields (survey number, owner name, city/taluk) and flags potential mismatches with listing details for **manual review**. Note: OCR extraction is decision-support only and does **not** legally certify document authenticity. Only an administrator can transition `verification_stage` to `approved` (`Verified`).',
  },
  {
    id: 'admin_workflows',
    roles: ['admin'],
    patterns: [/\b(admin|moderat|report|duplicate|audit|suspend|user)\b/i],
    title: 'Administrator Moderation & System Workflows',
    sourceCategory: 'Application Guidance',
    answer:
      'From the **Admin Dashboard (`/admin`)**, you can:\n- **Moderation Queue:** Review owner-submitted properties, inspect private deeds via OCR extraction, and mark `verification_stage` as `approved` (`Verified`) or `rejected`.\n- **Reports & Duplicates:** Resolve customer-submitted incorrect-listing reports and inspect Jaccard/similarity duplicate flags.\n- **Users:** View registered Customer/Owner accounts and suspend or reactivate accounts.\n- **Audit Logs & Recommendation Feedback:** Review `audit_logs` and customer relevance feedback analytics.',
  },
]

export function matchAppKnowledge(
  query: string,
  role: 'guest' | 'customer' | 'owner' | 'admin'
): AppKnowledgeEntry | null {
  const q = (query || '').trim()
  if (!q) return null
  for (const entry of PROPNEXA_KNOWLEDGE) {
    if (!entry.roles.includes(role)) continue
    if (entry.patterns.some((p) => p.test(q))) {
      return entry
    }
  }
  return null
}
