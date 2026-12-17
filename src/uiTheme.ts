export type UiTheme = 'light' | 'dark'
const KEY = 'subscription-mart:ui-theme'

export function readUiTheme(): UiTheme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyUiTheme(theme: UiTheme): void {
  document.documentElement.dataset.uiTheme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101b2b' : '#eff8ff')
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // 브라우저 저장소 접근 불가 시 화면에만 적용함
  }
}
