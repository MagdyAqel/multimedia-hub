/**
 * Build a PostgREST `or=` filter for a free-text search across columns.
 * Characters that have meaning in PostgREST filter syntax or LIKE patterns are
 * stripped so that user input can never alter the filter structure.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[,()%*_\\"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

export function buildIlikeOr(raw: string, columns: string[]): string | null {
  const term = sanitizeSearchTerm(raw)
  if (!term) return null
  return columns.map((c) => `${c}.ilike.*${term}*`).join(',')
}
