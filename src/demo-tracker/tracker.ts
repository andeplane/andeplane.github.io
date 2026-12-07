// The tracker loaded by every packaged demo (see scripts/demo-tracker.mjs for
// how it gets there). It is bundled on its own into /demos/site-tracker.js and
// wires src/lib/demo-analytics.ts to Mixpanel and the page.
//
// It runs on pages it knows nothing about, so it must never get in their way:
// it is loaded after the page, does nothing without a token or without
// storage, and every entry point swallows its own errors.

// The core build: no session recording and no remotely loaded modules.
import mixpanel from 'mixpanel-browser/src/loaders/loader-module-core'
import { createDemoAnalytics, homepageMatcher, type DemoPage, type DemoTracker } from '../lib/demo-analytics.ts'
import { mixpanelOptions } from '../lib/mixpanel-options.ts'

// First path segments owned by the homepage app, from its router (build-demos.mjs).
declare const __HOMEPAGE_SECTIONS__: readonly string[]

// What the inline snippet leaves on window.siteTrack for us.
interface Stub {
  // Calls made before this file loaded: [event, properties].
  q?: unknown
  // The demo's folder name.
  demo?: unknown
  // When the page was opened (Date.now()).
  t0?: unknown
}

const token = import.meta.env.VITE_MIXPANEL_TOKEN
const apiHost = import.meta.env.VITE_MIXPANEL_API_HOST

const safely = <Args extends unknown[]>(run: (...args: Args) => void) => (...args: Args) => {
  try {
    run(...args)
  } catch {
    // Analytics must never break the page it is watching.
  }
}

// Mixpanel keeps the visitor's id in localStorage (shared with the homepage).
// Without it every page would look like a new visitor, so nothing is sent.
function storageWorks(): boolean {
  try {
    const key = '__site_tracker__'
    window.localStorage.setItem(key, '1')
    window.localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

function navigationType(): string | null {
  const entry = performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming | undefined
  return entry?.type ?? null
}

function embedded(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

function start(): void {
  const stub = window.siteTrack as (Stub & SiteTrack) | undefined
  const demo = stub?.demo
  // Whatever happens below, calls from the demo stay harmless.
  window.siteTrack = () => {}
  if (!token || typeof demo !== 'string' || !demo || !storageWorks()) return

  mixpanel.init(token, mixpanelOptions(apiHost))
  const tracker: DemoTracker = {
    track(event, properties, viaBeacon) {
      mixpanel.track(event, properties, viaBeacon ? { transport: 'sendBeacon' } : undefined)
    },
  }
  const analytics = createDemoAnalytics(tracker, { demo, isHomepagePath: homepageMatcher(__HOMEPAGE_SECTIONS__) })
  const isVisible = () => document.visibilityState !== 'hidden'
  const page = (navigation: string | null): DemoPage => ({
    href: location.href,
    title: document.title,
    referrer: document.referrer,
    navigation,
    embedded: embedded(),
  })

  // Time on the page counts from when it was opened, not from when we loaded.
  analytics.pageViewed(page(navigationType()), typeof stub?.t0 === 'number' ? stub.t0 : Date.now(), isVisible())

  // The demo's own events: first the ones queued before we loaded, then live.
  const custom = safely((name: unknown, properties: unknown) => {
    analytics.custom(name, properties, location.href)
  })
  if (Array.isArray(stub?.q)) {
    for (const call of stub.q) if (Array.isArray(call)) custom(call[0], call[1])
  }
  window.siteTrack = custom

  const onClick = safely((event: MouseEvent) => {
    if (event.button > 1) return
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
    if (!(anchor instanceof HTMLAnchorElement)) return
    const newTab = anchor.target === '_blank' || event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey
    analytics.linkClicked({ href: anchor.href, text: anchor.textContent?.trim() || anchor.getAttribute('aria-label') || '', newTab }, location.href)
  })
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)

  // The first real input, as a sign that somebody used the demo. Only the kind
  // of input is recorded, never what was pressed or typed.
  const inputs: Record<string, string> = { pointerdown: 'pointer', touchstart: 'touch', keydown: 'keyboard', wheel: 'wheel' }
  const onInput = safely((event: Event) => {
    for (const type of Object.keys(inputs)) window.removeEventListener(type, onInput, true)
    const pointer = event.type === 'pointerdown' ? (event as PointerEvent).pointerType : ''
    analytics.interacted(pointer === 'touch' || pointer === 'pen' ? 'touch' : inputs[event.type]!, Date.now())
  })
  const watchInput = () => {
    for (const type of Object.keys(inputs)) window.addEventListener(type, onInput, { capture: true, passive: true })
  }
  watchInput()

  document.addEventListener('visibilitychange', safely(() => analytics.visibilityChanged(isVisible(), Date.now())))
  window.addEventListener('pagehide', safely(() => analytics.visibilityChanged(false, Date.now())))
  // Back from the back/forward cache: the visitor opened the demo again.
  window.addEventListener('pageshow', safely((event: PageTransitionEvent) => {
    if (!event.persisted) return
    analytics.pageViewed(page('back_forward'), Date.now(), isVisible())
    watchInput()
  }))
}

safely(start)()
