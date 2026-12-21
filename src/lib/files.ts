export type PreviewKind = 'pdf' | 'office' | 'image' | 'none'

const OFFICE_MIME = [
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

export function extensionOf(name: string | null | undefined): string {
  if (!name) return ''
  const clean = name.split(/[?#]/)[0]
  const dot = clean.lastIndexOf('.')
  return dot >= 0 ? clean.slice(dot + 1).toLowerCase() : ''
}

/** How a resource can be previewed inside the browser. */
export function previewKind(mime: string | null | undefined, name: string | null | undefined): PreviewKind {
  const ext = extensionOf(name)
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf'
  if ((mime && OFFICE_MIME.includes(mime)) || ['ppt', 'pptx', 'doc', 'docx'].includes(ext)) return 'office'
  if (mime?.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) return 'image'
  return 'none'
}

export function fileBadge(mime: string | null | undefined, name: string | null | undefined): string {
  const ext = extensionOf(name)
  if (ext) return ext.toUpperCase()
  if (mime === 'application/pdf') return 'PDF'
  return 'FILE'
}

/**
 * Microsoft's public Office viewer. The URL must be publicly reachable (a signed
 * Storage URL or a public /demo file) — it is shared with Microsoft, so this
 * preview only runs when the user explicitly asks for it.
 */
export function officeViewerUrl(absoluteFileUrl: string): string {
  return `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteFileUrl)}`
}

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024

export const ACCEPTED_UPLOAD_TYPES =
  '.pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg,.webp,application/pdf'
