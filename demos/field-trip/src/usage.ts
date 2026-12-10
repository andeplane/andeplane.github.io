// Anonymous usage statistics: the whole vocabulary of what this page reports about
// how it is used. The site adds its tracker to every packaged demo and gives the page
// `window.siteTrack` (see site-track.d.ts); it is undefined in local development and
// does nothing when tracking is off. Only fixed words and coarse numbers are sent.

type How = 'key' | 'button' | 'auto';

const send = (event: string, properties?: Record<string, string | number | boolean | null>) => window.siteTrack?.(event, properties);

export const usage = {
  /** The visitor pressed Start. `wait_s` is how long the shader took to compile. */
  exploringStarted(waitSeconds: number, touch: boolean): void {
    send('Exploring Started', { wait_s: Math.round(waitSeconds), touch });
  },
  modeChanged(mode: 'walk' | 'fly', how: How): void {
    send('Mode Changed', { mode, how });
  },
  viewChanged(view: 'picture' | 'steps' | 'normals' | 'distance', how: How): void {
    send('View Changed', { view, how });
  },
  qualityChanged(quality: 'low' | 'medium' | 'high', how: How): void {
    send('Quality Changed', { quality, how });
  },
  speedTestFinished(msAll: number, msMarch: number): void {
    send('Speed Test Finished', { ms_all: Math.round(msAll), ms_march: Math.round(msMarch) });
  },
  introReopened(): void {
    send('Intro Reopened');
  },
  timeScrubbed(): void {
    send('Time Scrubbed');
  },
  /** The page could not run here. */
  failed(reason: 'no-webgl2' | 'shader' | 'context-lost'): void {
    send('Start Failed', { reason });
  },
};
