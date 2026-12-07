// Analytics for the self-contained demos under /demos/<name>/. Like
// analytics.ts it decides what to send and nothing else: no Mixpanel SDK, no
// DOM, so it can be unit tested with plain fakes. src/demo-tracker/tracker.ts
// wires it to the browser; scripts/demo-tracker.mjs adds it to every demo.

import { normalizePath } from './analytics.ts'

// Every app shares one Mixpanel project. All demos send under one prefix and
// say which demo they are in the `demo` property, so a single report can
// compare them; the homepage keeps its own `Homepage.` prefix.
export const DEMO_EVENT_PREFIX = 'Demo.'

export type DemoEventValue = string | number | boolean | null
export type DemoEventProperties = Record<string, DemoEventValue>

export interface DemoTracker {
  track(event: string, properties: DemoEventProperties, viaBeacon: boolean): void
}

// The events every demo sends without any code of its own. A demo's custom
// events may not reuse these names.
export const AUTOMATIC_EVENTS = [
  'Page Viewed',
  'First Interaction',
  'Page Left',
  'Site Link Clicked',
  'Outbound Link Clicked',
] as const

export const MAX_EVENT_NAME_LENGTH = 60
export const MAX_PROPERTY_COUNT = 16
export const MAX_PROPERTY_VALUE_LENGTH = 80
export const MAX_QUERY_LENGTH = 200
// A demo that reports from a loop must not flood the project.
export const MAX_CUSTOM_EVENTS_PER_PAGE = 100

const PROPERTY_KEY = /^[a-z][a-z0-9_]{0,39}$/
// Set by the tracker on every event; a demo cannot overwrite them.
const RESERVED_KEYS = new Set(['demo', 'path', 'token', 'time', 'distinct_id'])

const collapse = (text: string) => text.trim().replace(/\s+/g, ' ')

// /demos/x/, /demos/x and /demos/x/index.html are one page.
export function demoPagePath(pathname: string): string {
  return normalizePath(pathname.replace(/\/index\.html$/, '/'))
}

// The homepage app owns "/" and every path under one of its sections
// ("projects", "blog", ...). The section list is taken from the router when
// the tracker is built, so it follows the site.
export function homepageMatcher(sections: readonly string[]): (pathname: string) => boolean {
  const known = new Set(sections)
  return pathname => {
    const first = pathname.split('/').filter(Boolean)[0]
    return first === undefined || known.has(first)
  }
}

function demoOf(pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean)
  return segments[0] === 'demos' && segments[1] && !segments[1].includes('.') ? segments[1] : null
}

export type ReferrerKind = 'direct' | 'homepage' | 'demo' | 'same-demo' | 'site' | 'external'

export interface ClassifiedReferrer {
  referrer_kind: ReferrerKind
  referrer_demo: string | null
  referrer_path: string | null
  referrer_host: string | null
}

// Where the visitor came from: the homepage app, another demo, this demo
// (a reload or one of its own pages), another page on this domain, another
// site, or nowhere we can see. Only the host of another site is kept.
export function classifyReferrer(
  referrer: string,
  pageUrl: string,
  demo: string,
  isHomepagePath: (pathname: string) => boolean,
): ClassifiedReferrer {
  const none = { referrer_demo: null, referrer_path: null, referrer_host: null }
  let from: URL
  try {
    from = new URL(referrer)
  } catch {
    return { referrer_kind: 'direct', ...none }
  }
  if (from.protocol !== 'http:' && from.protocol !== 'https:') return { referrer_kind: 'direct', ...none }
  if (from.origin !== new URL(pageUrl).origin) return { referrer_kind: 'external', ...none, referrer_host: from.host }

  const path = normalizePath(from.pathname)
  const fromDemo = demoOf(from.pathname)
  if (fromDemo) {
    return { referrer_kind: fromDemo === demo ? 'same-demo' : 'demo', ...none, referrer_demo: fromDemo, referrer_path: path }
  }
  return { referrer_kind: isHomepagePath(from.pathname) ? 'homepage' : 'site', ...none, referrer_path: path }
}

export type SiteDestination = 'home' | 'projects' | 'homepage' | 'demo' | 'site'

export type ClassifiedDemoLink =
  | { kind: 'site', url: string, destination: SiteDestination, toDemo: string | null, toPath: string }
  | { kind: 'outbound', url: string, host: string }

// A link that leaves the demo. Staying inside the demo (its own pages, files
// and fragments) is not a click worth an event; neither are mailto: links or
// files elsewhere on the domain. Same-origin destinations are told apart so a
// report can show how many visitors go on to the rest of the site:
// "home" is /, "projects" is the list of projects, "homepage" any other page
// of the homepage app, "demo" another demo, "site" another page on the domain.
export function classifyDemoLink(
  href: string,
  pageUrl: string,
  demo: string,
  isHomepagePath: (pathname: string) => boolean,
): ClassifiedDemoLink | null {
  let url: URL
  try {
    url = new URL(href, pageUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.origin !== new URL(pageUrl).origin) return { kind: 'outbound', url: url.href, host: url.host }

  // Links written when the homepage still used hash routes (/#/projects/x)
  // are redirected by it to /projects/x, so that is where they lead.
  const pathname = url.pathname === '/' && url.hash.startsWith('#/') ? url.hash.slice(1).split('?')[0]! : url.pathname
  const toDemo = demoOf(pathname)
  if (toDemo === demo) return null
  if (/\.[a-z0-9]+$/i.test(pathname) && !pathname.endsWith('.html')) return null

  const toPath = normalizePath(pathname)
  const site = (destination: SiteDestination) => ({ kind: 'site' as const, url: url.href, destination, toDemo, toPath })
  if (toDemo) return site('demo')
  if (toPath === '/') return site('home')
  if (toPath === '/projects') return site('projects')
  return site(isHomepagePath(pathname) ? 'homepage' : 'site')
}

export interface CustomEvent {
  event: string
  properties: DemoEventProperties
}

// What a demo passes to window.siteTrack(name, properties) is untrusted: it is
// reduced to a short name and a flat set of short, simple values. Anything
// else is dropped, so a mistake in a demo cannot send long text or objects.
export function customEvent(name: unknown, properties: unknown): CustomEvent | null {
  if (typeof name !== 'string') return null
  const event = collapse(name).slice(0, MAX_EVENT_NAME_LENGTH).trim()
  if (!event || (AUTOMATIC_EVENTS as readonly string[]).includes(event)) return null

  const clean: DemoEventProperties = {}
  if (properties && typeof properties === 'object' && !Array.isArray(properties)) {
    let count = 0
    for (const [key, value] of Object.entries(properties)) {
      if (count >= MAX_PROPERTY_COUNT) break
      if (!PROPERTY_KEY.test(key) || RESERVED_KEYS.has(key)) continue
      if (typeof value === 'string') clean[key] = collapse(value).slice(0, MAX_PROPERTY_VALUE_LENGTH)
      else if (typeof value === 'boolean' || value === null) clean[key] = value
      else if (typeof value === 'number' && Number.isFinite(value)) clean[key] = value
      else continue
      count++
    }
  }
  return { event, properties: clean }
}

export interface DemoPage {
  // The full address of the page (location.href).
  href: string
  title: string
  // document.referrer.
  referrer: string
  // How the page was reached: "navigate", "reload", "back_forward", ...
  navigation: string | null
  // True when the demo runs inside a frame on another page.
  embedded: boolean
}

export interface DemoLinkClick {
  href: string
  text: string
  newTab: boolean
}

export interface DemoAnalyticsConfig {
  demo: string
  isHomepagePath: (pathname: string) => boolean
}

export interface DemoAnalytics {
  // The page was opened (or brought back from the back/forward cache) at `now`.
  pageViewed(page: DemoPage, now: number, visible: boolean): void
  linkClicked(click: DemoLinkClick, pageHref: string): void
  // The first pointer, touch, key or wheel input on the page.
  interacted(input: string, now: number): void
  // The page became visible, or was hidden or closed.
  visibilityChanged(visible: boolean, now: number): void
  // An event of the demo's own, from window.siteTrack(). True when it was sent.
  custom(name: unknown, properties: unknown, pageHref: string): boolean
}

const seconds = (ms: number) => Math.max(0, Math.round(ms / 1000))

export function createDemoAnalytics(tracker: DemoTracker, config: DemoAnalyticsConfig): DemoAnalytics {
  const { demo, isHomepagePath } = config
  const send = (event: string, properties: DemoEventProperties, viaBeacon: boolean) =>
    tracker.track(DEMO_EVENT_PREFIX + event, { demo, ...properties }, viaBeacon)

  // One page view at a time: these describe the current one.
  let path: string | null = null
  let openedAt = 0
  let visibleSince: number | null = null
  let visibleMs = 0
  let interacted = false
  let left = false
  let customSent = 0

  return {
    pageViewed(page, now, visible) {
      const url = new URL(page.href)
      path = demoPagePath(url.pathname)
      openedAt = now
      visibleSince = visible ? now : null
      visibleMs = 0
      interacted = false
      left = false
      customSent = 0
      send('Page Viewed', {
        path,
        query: url.search ? url.search.slice(0, MAX_QUERY_LENGTH) : null,
        title: collapse(page.title).slice(0, 120) || null,
        navigation: page.navigation,
        embedded: page.embedded,
        ...classifyReferrer(page.referrer, page.href, demo, isHomepagePath),
      }, false)
    },

    linkClicked(click, pageHref) {
      const link = classifyDemoLink(click.href, pageHref, demo, isHomepagePath)
      if (!link) return
      const properties: DemoEventProperties = {
        url: link.url,
        link_text: collapse(click.text).slice(0, 120) || null,
        from_path: demoPagePath(new URL(pageHref).pathname),
      }
      // A link that replaces this page would cancel a normal request, so
      // send it as a beacon; a new tab leaves this page alive.
      const viaBeacon = !click.newTab
      if (link.kind === 'site') {
        send('Site Link Clicked', { ...properties, destination: link.destination, to_path: link.toPath, to_demo: link.toDemo }, viaBeacon)
      } else {
        send('Outbound Link Clicked', { ...properties, host: link.host }, viaBeacon)
      }
    },

    interacted(input, now) {
      if (path === null || interacted) return
      interacted = true
      send('First Interaction', { path, input, seconds_since_open: seconds(now - openedAt) }, false)
    },

    visibilityChanged(visible, now) {
      if (path === null) return
      if (visible) {
        if (visibleSince === null) visibleSince = now
        return
      }
      if (visibleSince !== null) {
        visibleMs += now - visibleSince
        visibleSince = null
      }
      // Sent once per page view, the first time the page is hidden or closed:
      // a later return to the tab is not counted, which keeps this an honest
      // lower bound instead of a guess at when the visit ended.
      if (left) return
      left = true
      send('Page Left', { path, visible_seconds: seconds(visibleMs), interacted }, true)
    },

    custom(name, properties, pageHref) {
      const custom = customEvent(name, properties)
      if (!custom || customSent >= MAX_CUSTOM_EVENTS_PER_PAGE) return false
      customSent++
      send(custom.event, { ...custom.properties, path: demoPagePath(new URL(pageHref).pathname) }, false)
      return true
    },
  }
}
