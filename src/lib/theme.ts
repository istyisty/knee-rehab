/** Light, dark, or whatever the phone is set to. Remembered on this device. */
export type Theme = 'auto' | 'light' | 'dark'

const KEY = 'kr.theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getTheme(): Theme {
  try { return (localStorage.getItem(KEY) as Theme) ?? 'auto' } catch { return 'auto' }
}

export function applyTheme(theme: Theme = getTheme()) {
  const dark = theme === 'dark' || (theme === 'auto' && media().matches)
  document.documentElement.classList.toggle('dark', dark)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111317' : '#eceef1')
}

export function setTheme(theme: Theme) {
  try { localStorage.setItem(KEY, theme) } catch { /* still applies for this visit */ }
  applyTheme(theme)
}

export function startTheme() {
  applyTheme()
  media().addEventListener('change', () => applyTheme())
}
