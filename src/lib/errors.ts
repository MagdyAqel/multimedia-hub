import type { TranslationKey } from './i18n/en'

const KNOWN_CODES = [
  'NOT_AUTHENTICATED',
  'FORBIDDEN',
  'QUIZ_NOT_AVAILABLE',
  'NO_QUESTIONS',
  'ATTEMPT_NOT_FOUND',
  'ATTEMPT_CLOSED',
  'TIME_UP',
  'QUIZ_RATE_LIMIT',
  'INVALID_OPTION',
  'QUESTION_NOT_IN_ATTEMPT',
  'ATTEMPT_NOT_SUBMITTED',
  'PRACTICE_DISABLED',
  'CANNOT_CHANGE_OWN_ROLE',
  'USER_NOT_FOUND',
  'INVALID_QUESTION_MEDIA',
  'QUESTION_MEDIA_NOT_FOUND',
  'QUESTION_MEDIA_UNAVAILABLE',
] as const
export type ErrorCode = (typeof KNOWN_CODES)[number]

/** Extract the stable error code raised by our Postgres functions, if any. */
export function errorCode(error: unknown): ErrorCode | null {
  const message = errorMessage(error)
  return KNOWN_CODES.find((code) => message === code || message.startsWith(`${code}:`)) ?? null
}

export function errorMessage(error: unknown): string {
  if (!error) return ''
  if (typeof error === 'string') return error
  if (error instanceof Error) return error.message
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return String(error)
}

/** Translate an error into a user-facing message. */
export function describeError(
  error: unknown,
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string,
): string {
  const code = errorCode(error)
  if (code) return t(`error.${code}` as TranslationKey)
  const message = errorMessage(error)
  if (/Failed to fetch|NetworkError|network/i.test(message)) return t('error.network')
  if (message.startsWith('INVALID_QUESTION:')) return message.replace('INVALID_QUESTION:', '').trim()
  return message || t('common.error')
}

type QueryResult = { data: unknown; error: null } | { data: null; error: { message: string } }

/** Throw Supabase errors so TanStack Query can surface them. */
export function unwrap<Result extends QueryResult>(result: Result): Extract<Result, { error: null }>['data'] {
  if (result.error) throw result.error instanceof Error ? result.error : new Error(errorMessage(result.error))
  return result.data as Extract<Result, { error: null }>['data']
}

/** JSON RPC return values have application-specific payload types. */
export function unwrapRpc<T>(result: QueryResult): T {
  return unwrap(result) as T
}
