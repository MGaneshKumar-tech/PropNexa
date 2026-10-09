# PropNexa — Property Verification Workflow & Moderation Engine

---

## 1. Evidence-Based Verification Pipeline

PropNexa enforces a 5-tier verification lifecycle to eliminate fake and phantom property listings:

```
[ Stage 1: Identity Checked ] ──> [ Stage 2: Evidence Submitted ] ──> [ Stage 3: Evidence Reviewed ]
                                                                             │
[ Stage 5: Approved / Published ] <── [ Stage 4: Listing Reviewed ] <────────┘
```

---

## 2. Document Processing & OCR Analysis

1. **Document Upload**:
   - Owners upload official title deeds into the private `ownership-documents` bucket.
   - Supported documents: Patta Certificate, Encumbrance Certificate (EC), Registered Sale Deed, Municipal Property Tax Receipt.
2. **Text Extraction & Consistency Checking**:
   - OCR extracts survey numbers, owner name, property address, and registration dates.
   - Extracted text is automatically compared against owner-entered listing information.
3. **Admin Moderation Queue**:
   - Platform administrators review OCR outputs, confidence scores, and flag signals in the Admin Console.
   - Approvals advance listings to `approved` and `published` status; incomplete documents trigger a re-upload request.
