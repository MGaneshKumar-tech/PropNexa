"""
PropNexa Document Text Extraction & Layout Parsing Engine.
Supports PDF title deeds (Patta, Chitta, EC, Sale Deeds) via pypdf
and digital/image evidence inspection via Pillow.

Notice: Document extraction extracts digital text and layout tokens for
administrative triage. It does not certify official title validity or
substitute for formal sub-registrar or revenue authority searches.
"""

import os
import re
import io
from typing import Dict, Any, Optional, List

try:
    import pypdf
except ImportError:
    pypdf = None

try:
    from PIL import Image
except ImportError:
    Image = None


SURVEY_NO_PATTERNS = [
    r"(?:survey\s*(?:no|number)?|s\.?\s*no\.?|patta\s*(?:no|number)?|r\.?\s*s\.?\s*no)[\s.:#-]*([0-9]+(?:\/[0-9]+[a-zA-Z0-9]*)?)",
    r"\b(?:sf\s*no\.?|r\.?s\.?)[\s.:]*([0-9]+(?:\/[0-9]+[a-zA-Z0-9]*)?)\b",
]

OWNER_NAME_PATTERNS = [
    r"(?:pattadhar|owner\s*name|holder\s*name|registered\s*owner)[\s.:-]*([a-zA-Z\s.]{3,40})",
    r"\b(?:thiru|tmt|dr|mr|mrs|shri)\.?\s+([a-zA-Z\s.]{3,35})\b",
]

DISTRICT_PATTERNS = [
    r"\b(?:chennai|kancheepuram|tiruvallur|coimbatore|bangalore|bengaluru|mumbai|hyderabad|madurai|salem|trichy)\b"
]


class DocumentInformationExtractor:
    @staticmethod
    def extract_from_bytes(file_bytes: bytes, filename: str) -> Dict[str, Any]:
        """
        Extract text, survey numbers, and metadata from document file bytes.
        Supports .pdf, .png, .jpg, .jpeg.
        """
        ext = os.path.splitext(filename)[1].lower()

        if not file_bytes or len(file_bytes) == 0:
            return {
                "status": "error",
                "error_code": "EMPTY_FILE",
                "message": "File is empty (0 bytes).",
                "extracted_fields": {},
            }

        if ext == ".pdf":
            return DocumentInformationExtractor._extract_pdf(file_bytes, filename)
        elif ext in [".png", ".jpg", ".jpeg", ".webp"]:
            return DocumentInformationExtractor._extract_image(file_bytes, filename)
        else:
            return {
                "status": "error",
                "error_code": "UNSUPPORTED_FORMAT",
                "message": f"Unsupported file format '{ext}'. Allowed: PDF, PNG, JPG, JPEG, WEBP.",
                "extracted_fields": {},
            }

    @staticmethod
    def _extract_pdf(file_bytes: bytes, filename: str) -> Dict[str, Any]:
        if not pypdf:
            return {
                "status": "error",
                "error_code": "DEPENDENCY_MISSING",
                "message": "pypdf package is not installed.",
                "extracted_fields": {},
            }

        try:
            reader = pypdf.PdfReader(io.BytesIO(file_bytes))
            if reader.is_encrypted:
                return {
                    "status": "error",
                    "error_code": "ENCRYPTED_PDF",
                    "message": "PDF is password-protected or encrypted. Please upload an unencrypted deed.",
                    "extracted_fields": {},
                }

            num_pages = len(reader.pages)
            full_text = []

            for i, page in enumerate(reader.pages):
                page_text = page.extract_text() or ""
                full_text.append(page_text)

            combined_text = "\n".join(full_text).strip()

            if not combined_text:
                return {
                    "status": "warning",
                    "error_code": "NO_EXTRACTABLE_TEXT",
                    "message": "PDF contains scanned bitmap pages without a digital text layer. Routed for manual verification review.",
                    "document_type": "scanned_pdf",
                    "pages_count": num_pages,
                    "extracted_fields": {},
                    "legal_disclaimer": "OCR and extraction are administrative assistance signals only; they do not certify legal title ownership.",
                }

            # Parse fields from combined digital text
            parsed_fields = DocumentInformationExtractor._parse_deed_text(combined_text)

            return {
                "status": "success",
                "document_type": "digital_pdf",
                "filename": filename,
                "pages_count": num_pages,
                "raw_text_snippet": combined_text[:600],
                "char_count": len(combined_text),
                "extracted_fields": parsed_fields,
                "confidence_score": 0.90 if parsed_fields.get("extracted_survey_number") else 0.65,
                "legal_disclaimer": "OCR and extraction are administrative assistance signals only; they do not certify legal title ownership.",
            }

        except Exception as e:
            return {
                "status": "error",
                "error_code": "CORRUPTED_DOCUMENT",
                "message": f"Failed to parse PDF document: {str(e)}",
                "extracted_fields": {},
            }

    @staticmethod
    def _extract_image(file_bytes: bytes, filename: str) -> Dict[str, Any]:
        if not Image:
            return {
                "status": "error",
                "error_code": "DEPENDENCY_MISSING",
                "message": "Pillow image library is not installed.",
                "extracted_fields": {},
            }

        try:
            img = Image.open(io.BytesIO(file_bytes))
            width, height = img.size
            format_name = img.format

            # Compute dHash (Difference Hash) for image duplicate detection
            dhash_str = DocumentInformationExtractor._compute_dhash(img)

            return {
                "status": "success",
                "document_type": "scanned_image_deed",
                "filename": filename,
                "dimensions": {"width": width, "height": height},
                "image_format": format_name,
                "perceptual_hash": dhash_str,
                "extracted_fields": {
                    "image_clarity": "high" if width >= 1200 and height >= 1200 else "standard",
                    "requires_manual_transcription": True,
                },
                "message": "Scanned document image verified. Image layout indexed for administrative inspection.",
                "legal_disclaimer": "OCR and extraction are administrative assistance signals only; they do not certify legal title ownership.",
            }
        except Exception as e:
            return {
                "status": "error",
                "error_code": "CORRUPTED_IMAGE",
                "message": f"Failed to inspect image deed: {str(e)}",
                "extracted_fields": {},
            }

    @staticmethod
    def _compute_dhash(image: Any, hash_size: int = 8) -> str:
        """Calculate difference hash (dHash) for an image (pure-Python using Pillow)."""
        # Resize to (hash_size + 1, hash_size) grayscale
        resized = image.convert("L").resize((hash_size + 1, hash_size), Image.Resampling.LANCZOS)
        pixels = list(resized.getdata())
        
        diff = []
        for row in range(hash_size):
            for col in range(hash_size):
                idx = row * (hash_size + 1) + col
                diff.append(pixels[idx] > pixels[idx + 1])
                
        # Convert boolean list to hex string
        decimal_val = 0
        for bit in diff:
            decimal_val = (decimal_val << 1) | (1 if bit else 0)
        return hex(decimal_val)[2:].zfill(hash_size * hash_size // 4)

    @staticmethod
    def _parse_deed_text(text: str) -> Dict[str, Any]:
        """Parse structured fields from extracted deed text using rule-based NLP."""
        fields: Dict[str, Any] = {}

        # 1. Survey Number
        for pat in SURVEY_NO_PATTERNS:
            match = re.search(pat, text, re.IGNORECASE)
            if match:
                fields["extracted_survey_number"] = match.group(1).strip()
                break

        # 2. Owner / Pattadhar Name
        for pat in OWNER_NAME_PATTERNS:
            match = re.search(pat, text, re.IGNORECASE)
            if match:
                candidate_name = match.group(1).strip()
                # Clean trailing titles/numbers
                cleaned = re.sub(r"[\d\n\r,]+", "", candidate_name).strip()
                if len(cleaned) >= 3:
                    fields["extracted_owner"] = cleaned.title()
                    break

        # 3. District / Locality
        for pat in DISTRICT_PATTERNS:
            match = re.search(pat, text, re.IGNORECASE)
            if match:
                fields["extracted_district"] = match.group(0).strip().title()
                break

        # 4. Document Classification Keyword
        lower = text.lower()
        if "patta" in lower or "chitta" in lower:
            fields["inferred_document_type"] = "patta_chitta"
        elif "sale deed" in lower or "conveyance" in lower:
            fields["inferred_document_type"] = "sale_deed"
        elif "encumbrance" in lower or "form no. 15" in lower:
            fields["inferred_document_type"] = "encumbrance_certificate"
        elif "tax receipt" in lower or "property tax" in lower:
            fields["inferred_document_type"] = "tax_receipt"
        else:
            fields["inferred_document_type"] = "title_evidence"

        return fields
