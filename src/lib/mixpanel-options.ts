// The Mixpanel client settings shared by the homepage (src/lib/mixpanel.ts) and
// the tracker added to every demo (src/demo-tracker/tracker.ts). Both run on
// the same origin with the same project token, so identical settings give a
// visitor one Mixpanel identity whether they are on the homepage or in a demo.

export interface MixpanelOptions {
  api_host?: string
  track_pageview: false
  autocapture: false
  persistence: 'localStorage'
  batch_requests: false
}

export function mixpanelOptions(apiHost: string | undefined): MixpanelOptions {
  return {
    ...(apiHost ? { api_host: apiHost } : {}),
    // Page views and clicks are sent by our own code; nothing is captured automatically.
    track_pageview: false,
    autocapture: false,
    persistence: 'localStorage',
    // A visit is a handful of events, often ending in a jump to a demo or a
    // closed tab; send each one straight away instead of batching.
    batch_requests: false,
  }
}
