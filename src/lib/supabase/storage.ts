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
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const ALLOWED_DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg', 'image/webp']
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB (for images & deeds)
const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB (for walkthrough videos)

export function isVideoUrl(url?: string | null): boolean {
  if (!url) return false
  const clean = url.split('?')[0].toLowerCase()
  return clean.endsWith('.mp4') || clean.endsWith('.webm') || clean.endsWith('.mov') || clean.endsWith('.m4v')
}

export function extractStoragePathFromPublicUrl(url: string, bucket: string): string | null {
  try {
    const marker = `/storage/v1/object/public/${bucket}/`
    const idx = url.indexOf(marker)
    if (idx === -1) return null
    return decodeURIComponent(url.slice(idx + marker.length).split('?')[0])
  } catch {
    return null
  }
}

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
      return { path: '', url: '', error: 'Image size exceeds 5MB maximum limit.' }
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
 * Uploads a property walkthrough video to the 'property-images' bucket
 */
export async function uploadPropertyVideo(
  file: File,
  userId: string,
  propertyId: string
): Promise<UploadResult> {
  try {
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      return { path: '', url: '', error: 'Video size exceeds 25MB maximum limit.' }
    }
    const lowerName = file.name.toLowerCase()
    const hasAllowedExt =
      lowerName.endsWith('.mp4') || lowerName.endsWith('.webm') || lowerName.endsWith('.mov')
    if (
      (file.type && !ALLOWED_VIDEO_TYPES.includes(file.type.toLowerCase())) ||
      (!file.type && !hasAllowedExt)
    ) {
      return { path: '', url: '', error: 'Invalid video format. Allowed formats: MP4, WEBM, MOV.' }
    }

    const supabase = createClient()
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_')
    const filePath = `${userId}/${propertyId}/${Date.now()}_vid_${cleanFileName}`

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
    const msg = err instanceof Error ? err.message : 'Video upload failed'
    return { path: '', url: '', error: msg }
  }
}

export async function deletePropertyMediaObject(urlOrPath: string): Promise<void> {
  try {
    const supabase = createClient()
    const storagePath =
      extractStoragePathFromPublicUrl(urlOrPath, 'property-images') || urlOrPath
    if (!storagePath || storagePath.startsWith('http')) return
    await supabase.storage.from('property-images').remove([storagePath])
  } catch {
    // Non-blocking cleanup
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
      return { path: '', url: '', error: 'Document size exceeds 5MB maximum limit.' }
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
      return { path: '', url: '', error: 'Document size exceeds 5MB maximum limit.' }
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
