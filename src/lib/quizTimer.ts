/**
 * Remaining exam time in whole seconds, corrected for the difference between
 * the server clock and the client clock (the deadline is set by the server).
 *
 * clockOffsetMs = serverNow - clientNowAtFetch
 */
export function remainingSeconds(deadlineIso: string | null, clockOffsetMs: number, clientNowMs = Date.now()): number | null {
  if (!deadlineIso) return null
  const deadline = new Date(deadlineIso).getTime()
  const serverNow = clientNowMs + clockOffsetMs
  return Math.max(0, Math.ceil((deadline - serverNow) / 1000))
}

export function clockOffset(serverNowIso: string, clientNowMs = Date.now()): number {
  const server = new Date(serverNowIso).getTime()
  return Number.isFinite(server) ? server - clientNowMs : 0
}

/** Severity used to colour the countdown. */
export function timerTone(remaining: number | null, total: number | null): 'normal' | 'warning' | 'danger' {
  if (remaining === null || !total) return 'normal'
  if (remaining <= 30 || remaining / total <= 0.1) return 'danger'
  if (remaining / total <= 0.25) return 'warning'
  return 'normal'
}
