/**
 * End-to-end smoke test against a running app + LOCAL Supabase stack.
 *
 *   npx supabase start && npx supabase db reset
 *   npm run build && npx vite preview --port 4173      (with .env.local pointing at the local stack)
 *   node e2e/smoke.mjs
 *
 * Install Chromium with `npx playwright install chromium`. Promotes the test user
 * to admin through the local database URL (never run this against production).
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createAccessibilityAudit } from './accessibility.mjs'

// CommonJS resolution so a globally installed Playwright (NODE_PATH) also works.
const { chromium } = createRequire(import.meta.url)('playwright')

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:4173'
const DB_URL = process.env.E2E_DB_URL ?? 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'
const SHOTS = process.env.E2E_SCREENSHOTS ?? 'e2e/screenshots'
const RUN = Date.now().toString(36)
const email = `student${RUN}@example.test`
const password = 'demo-password-123'
mkdirSync(SHOTS, { recursive: true })

const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM_PATH })
const context = await browser.newContext({ viewport: { width: 1280, height: 860 } })
const page = await context.newPage()
const consoleErrors = []
const accessibility = createAccessibilityAudit()
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
page.on('pageerror', (e) => consoleErrors.push(String(e)))
const step = (s) => console.log(`• ${s}`)
const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })

async function checkMobileWidth(label) {
  const original = page.viewportSize()
  try {
    await page.setViewportSize({ width: 390, height: 844 })
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    if (width > 390) throw new Error(`${label} overflows the 390px viewport by ${width - 390}px`)
  } finally {
    await page.setViewportSize(original)
  }
}

try {
  step('home page renders in Arabic RTL')
  await page.goto(BASE)
  await page.getByRole('heading', { level: 1 }).waitFor()
  if ((await page.getAttribute('html', 'dir')) !== 'rtl') throw new Error('expected RTL by default')
  await page.getByText('[تجريبي] مقدمة في أنظمة الوسائط المتعددة').first().waitFor()
  await shot('01-home-ar')
  await accessibility.check(page, 'Home')

  step('switch to English')
  await page.getByRole('button', { name: /تغيير اللغة إلى الإنجليزية/ }).click()
  if ((await page.getAttribute('html', 'dir')) !== 'ltr') throw new Error('expected LTR after toggle')

  step('sign up a student (real Supabase Auth)')
  await page.goto(`${BASE}/signup`)
  await page.getByLabel('Full name').fill('E2E Student')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.getByRole('heading', { name: 'My dashboard' }).waitFor()

  step('browse courses filtered by year, open a course')
  await page.goto(`${BASE}/courses`)
  await page.getByRole('button', { name: 'First Year' }).click()
  await accessibility.check(page, 'Course catalog')
  await page.getByRole('link', { name: /Introduction to Multimedia Systems/ }).click()
  await page.getByRole('heading', { name: /Introduction to Multimedia Systems/ }).waitFor()
  await page.getByText('[DEMO] Lecture 1 – Media types').waitFor()
  if (await page.getByText('Lecture 3 (draft').count()) throw new Error('draft resource leaked to student')
  await shot('02-course')
  await accessibility.check(page, 'Course resources')

  step('filter course resources by type and restore the full list')
  const resourceType = page.getByRole('combobox', { name: 'Type' })
  const summary = page.getByText('[DEMO] Summary – Sampling & quantization')
  const lecture = page.getByText('[DEMO] Lecture 1 – Media types')
  const originalTabLabel = await page.getByRole('tab').first().innerText()
  await resourceType.selectOption('summary')
  await summary.waitFor()
  await lecture.waitFor({ state: 'hidden' })
  const filteredTabLabel = await page.getByRole('tab').first().innerText()
  if (filteredTabLabel !== originalTabLabel) throw new Error('filter changed the overall resources count')
  await checkMobileWidth('Filtered course resources')
  await resourceType.selectOption('other')
  await page.getByText('No materials of this type.').waitFor()
  await resourceType.selectOption('')
  await lecture.waitFor()

  step('preview a PDF')
  await page.getByRole('button', { name: 'Preview' }).first().click()
  await page.locator('dialog iframe').waitFor()
  await page.getByRole('button', { name: 'Close' }).click()

  step('search resources')
  await page.goto(`${BASE}/search`)
  await page.getByLabel('Search').fill('summary')
  await page.getByText('[DEMO] Summary – Sampling & quantization').waitFor()
  await accessibility.check(page, 'Resource search')

  step('exam mode: answer, submit, server grading, review')
  await page.goto(`${BASE}/courses/d0000000-0000-4000-8000-000000000001`)
  await page.getByRole('tab', { name: /Quizzes/ }).click()
  await page.getByRole('link', { name: /Multimedia fundamentals quiz/ }).click()
  await page.getByRole('button', { name: 'Start' }).first().waitFor()
  await checkMobileWidth('Quiz introduction')
  await accessibility.check(page, 'Quiz introduction')
  await page.getByRole('button', { name: 'Start' }).nth(1).click()
  await page.getByRole('timer').waitFor()
  for (let i = 0; i < 5; i++) {
    await page.locator('fieldset input[type=radio]').first().check()
    await page.getByText('Saved').waitFor()
    if (i < 4) await page.getByRole('button', { name: 'Next' }).click()
  }
  await page.waitForTimeout(1500)
  const timerText = (await page.getByRole('timer').innerText()).trim()
  if (timerText === '5:00') throw new Error('exam countdown is not ticking')
  await shot('03-exam')
  await accessibility.check(page, 'Exam question')
  await page.getByRole('button', { name: 'Submit' }).last().click()
  await page.locator('dialog').getByRole('button', { name: 'Submit' }).click()
  await page.getByRole('heading', { name: 'Answer review' }).waitFor()
  await shot('04-review')
  await accessibility.check(page, 'Attempt review')

  step('practice mode gives immediate feedback')
  await page.getByRole('link', { name: 'Try again' }).click()
  await page.getByRole('button', { name: 'Start' }).first().click()
  await page.locator('fieldset input[type=radio]').first().check()
  await page.getByText(/^(Correct!|Incorrect)$/).first().waitFor()
  await shot('05-practice-feedback')
  await page.getByRole('button', { name: 'Finish' }).first().click()
  await page.getByRole('heading', { name: 'Answer review' }).waitFor()

  step('dashboard and mistakes review')
  await page.goto(`${BASE}/dashboard`)
  await page.getByText('Quizzes taken').waitFor()
  await page.locator('main table').last().waitFor()
  await checkMobileWidth('Dashboard')
  await shot('06-dashboard')
  await accessibility.check(page, 'Dashboard')
  await page.goto(`${BASE}/mistakes`)
  await page.getByRole('heading', { name: 'Mistakes review' }).waitFor()
  await accessibility.check(page, 'Mistakes review')

  await page.goto(`${BASE}/profile`)
  await page.getByLabel('Full name').waitFor()
  step('save and reload private profile identity')
  await page.getByRole('textbox', { name: 'Username', exact: true }).fill('student_' + RUN.toUpperCase())
  await page.getByRole('radio', { name: 'Maker' }).check()
  await page.getByLabel('Avatar background').selectOption('sea')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByText('Profile saved.').waitFor()
  await page.reload()
  const savedUsername = await page.getByRole('textbox', { name: 'Username', exact: true }).inputValue()
  if (savedUsername !== 'student_' + RUN) throw new Error('username was not saved in normalized form')
  if (!(await page.getByRole('radio', { name: 'Maker' }).isChecked())) throw new Error('avatar was not saved')
  if ((await page.getByLabel('Avatar background').inputValue()) !== 'sea') throw new Error('background was not saved')
  await checkMobileWidth('Profile')
  await shot('06b-profile')
  await accessibility.check(page, 'Profile')
  await page.goto(`${BASE}/bookmarks`)
  await page.getByRole('tab', { name: 'Saved questions' }).waitFor()
  await accessibility.check(page, 'Bookmarks')

  step('save private grade calculations and restore a focus timer')
  await page.goto(`${BASE}/study`)
  await page.getByLabel('Weight (%)', { exact: true }).fill('40')
  await page.getByLabel('Maximum raw mark').fill('20')
  await page.getByLabel('Raw marks').fill('12, 18')
  await page.getByLabel('Target grade (%)').fill('84')
  await page.getByText('Required average on the remaining weight: 80%').waitFor()
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByText('Private grade sheet saved.').waitFor()
  await page.reload()
  await page.getByText('Required average on the remaining weight: 80%').waitFor()
  await checkMobileWidth('Grades')
  await shot('06c-grades')
  await page.getByRole('tab', { name: 'Focus timer' }).click()
  await page.getByText('25:00', { exact: true }).waitFor()
  await page.getByText('Timer settings', { exact: true }).click()
  await page.getByRole('textbox', { name: 'Focus', exact: true }).fill('1')
  await page.getByRole('textbox', { name: 'Focus', exact: true }).blur()
  await page.getByRole('button', { name: 'Start', exact: true }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Pause', exact: true }).click()
  await page.getByRole('button', { name: 'Resume', exact: true }).waitFor()
  await page.clock.install()
  await page.getByRole('button', { name: 'Resume', exact: true }).click()
  await page.clock.fastForward(61_000)
  await page.getByText('Session complete', { exact: true }).waitFor()
  await page.getByText('1 minutes', { exact: true }).waitFor()
  await checkMobileWidth('Focus timer')
  await shot('06d-focus')

  step('students cannot open the admin area')
  await page.goto(`${BASE}/admin/courses`)
  await page.getByText('This area is for administrators only.').waitFor()

  step('promote to admin (SQL, as documented in README)')
  execFileSync('psql', [DB_URL, '-qc', `update public.profiles set role='admin' where email='${email}'`])
  await page.reload()
  await page.getByRole('button', { name: 'New course' }).waitFor()
  await page.getByText('[DEMO] Graduation Project (draft – unpublished)').waitFor()
  await checkMobileWidth('Admin courses')
  await accessibility.check(page, 'Admin courses')
  await page.goto(`${BASE}/admin`)
  await page.getByRole('heading', { name: 'Overview' }).waitFor()
  await page.getByRole('link', { name: 'Student view' }).click()
  await page.waitForURL('**/dashboard')
  await page.goto(`${BASE}/admin/courses`)
  await page.getByRole('button', { name: 'New course' }).waitFor()

  step('admin creates a course, uploads a PDF to Storage, creates a quiz and imports questions')
  await page.getByRole('button', { name: 'New course' }).click()
  await page.getByLabel('Course code').fill(`E2E${RUN.slice(-6).toUpperCase()}`)
  await page.getByLabel('Title (Arabic)').fill('مقرر اختبار آلي')
  await page.getByLabel('Title (English)').fill(`E2E Test Course ${RUN}`)
  await page.getByLabel('Published (visible to students)').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('link', { name: `E2E Test Course ${RUN}` }).click()
  await page.getByRole('button', { name: 'Add resource' }).click()
  await page.getByLabel('Title (Arabic)').fill('محاضرة مرفوعة')
  await page.getByLabel('Title (English)').fill(`Uploaded lecture ${RUN}`)
  await page.getByLabel(/^File/).setInputFiles('public/demo/demo-lecture.pdf')
  await page.getByLabel('Published (visible to students)').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByText('demo-lecture.pdf').waitFor()
  await accessibility.check(page, 'Admin course editor')
  await page.getByRole('button', { name: 'New quiz' }).click()
  await page.getByLabel('Title (Arabic)').fill('اختبار مستورد')
  await page.getByLabel('Title (English)').fill('Imported quiz')
  await page.getByLabel('Published (visible to students)').check()
  await page.getByRole('button', { name: 'Save' }).click()
  await page.getByRole('heading', { name: 'Imported quiz' }).waitFor()
  await page.getByRole('button', { name: 'Import CSV / JSON' }).click()
  await page.getByLabel('Choose a .csv or .json file').setInputFiles({
    name: 'q.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'type,prompt,option_a,option_b,option_c,correct,explanation,points\nmcq,"2+2?",3,4,5,B,basic,1\ntrue_false,"Sky is blue",,,,true,,1\n',
    ),
  })
  await page.getByRole('button', { name: 'Import 2 questions' }).click()
  await page.getByText('Imported 2 questions.').waitFor()
  await page.getByRole('button', { name: 'Close' }).last().click()
  await page.getByText('2+2?').waitFor()
  await shot('07-admin-quiz')
  await accessibility.check(page, 'Admin quiz editor')

  step('uploaded file is served through a signed Storage URL')
  await page.goto(`${BASE}/search`)
  await page.getByLabel('Search').fill(`Uploaded lecture ${RUN}`)
  await page.getByText(`Uploaded lecture ${RUN}`).waitFor()
  await page.getByRole('button', { name: 'Preview' }).first().click()
  const src = await page.locator('dialog iframe').getAttribute('src')
  if (!src?.includes('/storage/v1/object/sign/course-files/')) throw new Error(`expected signed URL, got ${src}`)
  const res = await page.request.get(src)
  if (res.status() !== 200) throw new Error(`signed URL returned ${res.status()}`)
  await page.getByRole('button', { name: 'Close' }).click()

  step('users page and dark mode')
  await page.goto(`${BASE}/admin/users`)
  await page.getByText(email).waitFor()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await shot('08-admin-users-dark')
  await accessibility.check(page, 'Admin users')

  step('mobile layout (Arabic)')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/courses`)
  await page.getByRole('heading', { name: 'Courses', exact: true }).waitFor()
  await page.getByRole('button', { name: /Switch language to Arabic/ }).click()
  await page.getByRole('button', { name: 'القائمة' }).click()
  await shot('09-mobile-ar-dark')
  await accessibility.check(page, 'Mobile catalog and navigation')

  const relevant = consoleErrors.filter((e) => !/favicon|ERR_ABORTED/.test(e))
  if (relevant.length) throw new Error(`console errors:\n${relevant.join('\n')}`)
  accessibility.assertClean()
  console.log('✔ e2e smoke test passed')
} catch (e) {
  await shot('failure').catch(() => {})
  console.error('✖ e2e failed:', e.message)
  console.error(consoleErrors.join('\n'))
  process.exitCode = 1
} finally {
  await browser.close()
}
