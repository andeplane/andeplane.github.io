export const BACKGROUNDS = [
  { id: 'porous', label: 'Living rock' },
  { id: 'flow', label: 'Flow' },
  { id: 'flow-lenia', label: 'Flow + Lenia' },
  { id: 'flow-gray-scott', label: 'Flow + Gray-Scott' },
  { id: 'lj-life', label: 'LJ Life' },
  { id: 'off', label: 'Off' },
] as const

export type BackgroundChoice = (typeof BACKGROUNDS)[number]['id']

export const DEFAULT_BACKGROUND: BackgroundChoice = 'porous'
const STORAGE_KEY = 'site-background'
const PICKER_KEY = 'site-background-picker'

const isChoice = (v: string | null): v is BackgroundChoice => BACKGROUNDS.some(b => b.id === v)

/** `?bg=<id>` picks a background and remembers it; it also shows the picker for this visit. */
export function readChoice(): { choice: BackgroundChoice; picker: boolean } {
  let choice: BackgroundChoice = DEFAULT_BACKGROUND
  let picker = false
  try {
    const param = new URLSearchParams(window.location.search).get('bg')
    if (param !== null) {
      sessionStorage.setItem(PICKER_KEY, '1')
      if (isChoice(param)) localStorage.setItem(STORAGE_KEY, param)
    }
    const stored = localStorage.getItem(STORAGE_KEY)
    if (isChoice(stored)) choice = stored
    picker = sessionStorage.getItem(PICKER_KEY) === '1'
  } catch {
    // Storage can be blocked; fall back to the default.
  }
  return { choice, picker }
}

export function storeChoice(choice: BackgroundChoice) {
  try { localStorage.setItem(STORAGE_KEY, choice) } catch { /* ignore */ }
}
