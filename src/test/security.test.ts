import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? files(p) : [p]
  })
}

describe('frontend security guards', () => {
  const sources = files(join(__dirname, '..')).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts'))

  it('never references privileged Supabase keys', () => {
    for (const f of sources) {
      const text = readFileSync(f, 'utf8')
      expect(text, f).not.toMatch(/service_role|SERVICE_ROLE|sb_secret_/)
    }
  })

  it('only reads VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY from the environment', () => {
    const vars = new Set<string>()
    for (const f of sources) {
      for (const m of readFileSync(f, 'utf8').matchAll(/VITE_[A-Z_]+/g)) vars.add(m[0])
    }
    expect([...vars].sort()).toEqual(['VITE_SUPABASE_ANON_KEY', 'VITE_SUPABASE_URL'])
  })

  it('never reads the answer-key tables from student code', () => {
    const student = sources.filter((f) => !f.includes(`${join('pages', 'admin')}`) && !f.endsWith(join('api', 'admin.ts')))
    for (const f of student) {
      expect(readFileSync(f, 'utf8'), f).not.toMatch(/from\('(questions|question_options)'\)/)
    }
  })
})
