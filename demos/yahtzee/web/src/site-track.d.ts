/**
 * `window.siteTrack`: how a demo under /demos/<name>/ sends its own analytics events.
 *
 * Every packaged demo gets the site's tracker automatically (scripts/demo-tracker.mjs),
 * which already records page opens, first interaction, time on page and links that
 * leave the demo. Use this for what is specific to the demo:
 *
 *     window.siteTrack?.('Language Selected', { language: 'nb', how: 'picker' })
 *
 * - Always call it with `?.`: the function does not exist in local development
 *   (`npm run dev` in the demo), and it does nothing when tracking is disabled.
 * - It never throws, and it is safe to call before the tracker has loaded: early
 *   calls are queued (up to 50) and sent once it has.
 * - The event is sent to Mixpanel as `Demo.<event>` with the property `demo` set to
 *   the demo's folder name and `path` to the page, so do not repeat those.
 * - Event names: short "Object Verbed" in title case, at most 60 characters.
 * - Properties: at most 16, keys in snake_case, values a short string (cut to 80
 *   characters), a number, a boolean or null. Anything else is dropped.
 * - Send only coarse, non-personal values (ids, codes, names of options). Never send
 *   what a visitor typed, and never names, addresses or free text.
 * - At most 100 custom events are sent per page view.
 *
 * To use it from a demo, copy this file into the demo's `src/` (the demos are separate
 * packages and cannot import from the site); tests/demos keeps the copies identical.
 */
type SiteTrackValue = string | number | boolean | null;

interface SiteTrack {
  (event: string, properties?: Record<string, SiteTrackValue>): void;
}

interface Window {
  siteTrack?: SiteTrack;
}
