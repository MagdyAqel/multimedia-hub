import AxeBuilder from '@axe-core/playwright'

const languageToggle = /(Switch language to Arabic|تغيير اللغة إلى الإنجليزية)$/
const themeToggle = /^(Switch to (dark|light) mode|التبديل إلى الوضع (الداكن|الفاتح))$/

export function createAccessibilityAudit() {
  const failures = new Map()
  let scans = 0

  async function scan(page, label) {
    // Scan the settled theme and its styles instead of intermediate transition colors.
    await page.mouse.move(0, 0)
    await page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      await Promise.all(document.getAnimations().filter((animation) =>
        animation instanceof CSSTransition,
      ).map((animation) => animation.finished.catch(() => {})))
    })
    const mode = await page.locator('html').evaluate((root) =>
      `${root.lang}/${root.classList.contains('dark') ? 'dark' : 'light'}`,
    )
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze()
    scans += 1
    for (const violation of results.violations) {
      for (const node of violation.nodes) {
        const target = node.target.join(' > ')
        const message = node.failureSummary?.trim()
        const identity = `${violation.id} ${target}\n${message}`
        if (!failures.has(identity)) failures.set(identity, new Set())
        failures.get(identity).add(`${label} (${mode})`)
      }
    }
    return mode
  }

  return {
    async check(page, label) {
      const modes = new Set([await scan(page, label)])
      await page.getByRole('button', { name: themeToggle }).click()
      modes.add(await scan(page, label))
      await page.getByRole('button', { name: languageToggle }).click()
      modes.add(await scan(page, label))
      await page.getByRole('button', { name: themeToggle }).click()
      modes.add(await scan(page, label))
      await page.getByRole('button', { name: languageToggle }).click()
      if (modes.size !== 4) throw new Error(`Expected both themes and languages for ${label}: ${[...modes].join(', ')}`)
    },
    assertClean() {
      if (failures.size) {
        const report = [...failures].map(([failure, pages]) => `${[...pages].join(', ')}\n${failure}`)
        throw new Error(`Accessibility violations in ${scans} scans:\n${report.join('\n\n')}`)
      }
      console.log(`✔ axe accessibility checks passed (${scans} scans)`)
    },
  }
}
