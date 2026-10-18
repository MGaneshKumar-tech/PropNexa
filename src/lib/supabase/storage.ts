import { createClient } from './client'

/**
 * PropNexa Supabase Storage Upload & Access Utility
 * Enforces RLS path conventions: {user_id}/{entity_id}/{filename}
 */

export interface UploadResult {
  path: string
  url: string
  error: string | null
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg']
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

/**
 * Uploads a public property photo to the 'property-images' bucket
 */
export async function uploadPropertyImage(
  file: File,
  userId: string,
  propertyId: string
): Promise<UploadResult> {
  try {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { path: '', url: '', error: 'File size exceeds 10MB maximum limit.' }
    }
    if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
      return { path: '', url: '', error: 'Invalid image format. Allowed formats: JPG, PNG, WEBP.' }
    }

    const supabase = createClient()
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const filePath = `${userId}/${propertyId}/${Date.now()}_${cleanFileName}`

    const { data, error } = await supabase.storage
      .from('property-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (error) {
      return { path: '', url: '', error: error.message }
    }

    const { data: publicUrlData } = supabase.storage
      .from('property-images')
      .getPublicUrl(data.path)

    return {
      path: data.path,
      url: publicUrlData.publicUrl,
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Upload failed'
    return { path: '', url: '', error: msg }
  }
}

/**
 * Uploads a sensitive ownership deed (Patta, EC, Sale Deed) to private 'ownership-documents' bucket
 */
export async function uploadOwnershipDocument(
  file: File,
  userId: string,
  propertyId: string
): Promise<UploadResult> {
  try {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { path: '', url: '', error: 'Document size exceeds 10MB maximum limit.' }
    }
    if (file.type && !ALLOWED_DOC_TYPES.includes(file.type.toLowerCase())) {
      return { path: '', url: '', error: 'Invalid document format. Allowed formats: PDF, PNG, JPG.' }
    }

    const supabase = createClient()
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const filePath = `${userId}/${propertyId}/${Date.now()}_${cleanFileName}`

    const { data, error } = await supabase.storage
      .from('ownership-documents')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (error) {
      return { path: '', url: '', error: error.message }
    }

    return {
      path: data.path,
      url: '', // Private bucket: Must use createSignedUrl for access
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Document upload failed'
    return { path: '', url: '', error: msg }
  }
}

/**
 * Uploads a sensitive tenant ID or income proof to private 'tenant-documents' bucket
 */
export async function uploadTenantDocument(
  file: File,
  userId: string,
  applicationId: string
): Promise<UploadResult> {
  try {
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return { path: '', url: '', error: 'Document size exceeds 10MB maximum limit.' }
    }
    if (file.type && !ALLOWED_DOC_TYPES.includes(file.type.toLowerCase())) {
      return { path: '', url: '', error: 'Invalid document format. Allowed formats: PDF, PNG, JPG.' }
    }

    const supabase = createClient()
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const filePath = `${userId}/${applicationId}/${Date.now()}_${cleanFileName}`

    const { data, error } = await supabase.storage
      .from('tenant-documents')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
      })

    if (error) {
      return { path: '', url: '', error: error.message }
    }

    return {
      path: data.path,
      url: '', // Private bucket: Must use createSignedUrl for access
      error: null,
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Tenant document upload failed'
    return { path: '', url: '', error: msg }
  }
}

/**
 * Generates a short-lived Signed URL for authorized access to private evidence documents
 */
export async function getPrivateDocumentSignedUrl(
  bucket: 'ownership-documents' | 'tenant-documents',
  path: string,
  expiresInSeconds: number = 3600
): Promise<{ signedUrl: string | null; error: string | null }> {
  try {
    const supabase = createClient()
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds)

    if (error) {
      return { signedUrl: null, error: error.message }
    }

    return { signedUrl: data.signedUrl, error: null }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Failed to generate signed URL'
    return { signedUrl: null, error: msg }
  }
}
