/**
 * The iOS app "Beat Yahtzee" is this web game built with `vite build --mode
 * app` (see capacitor.config.ts and ../IOS.md). Everything that differs from
 * the web page is decided here, from the build mode, so the web build keeps
 * none of it:
 *
 * - the title ("Beat Yahtzee" in the app, "Maxi Yatzy" on the web);
 * - links to the site ("/", "/projects") open https://andeplane.github.io in
 *   Safari, not inside the app; other http(s) links open in Safari too
 *   (Capacitor hands every navigation away from the app to the system);
 * - a link to another view of the game that would open a new window (the
 *   replays of the Statistics view) opens in place, as the app has one window;
 * - haptics for the game's moments (hold, roll, landing, score, celebrations).
 *
 * The site's tracker is never part of the app (it is added to the packaged web
 * page by the site's build, not by Vite), so `window.siteTrack?.()` does
 * nothing there.
 */
import { hapticFor, onGameFx, type HapticKind } from "./effects/gameEvents.ts";

export const IN_APP = import.meta.env.MODE === "app";
export const GAME_TITLE = IN_APP ? "Beat Yahtzee" : "Maxi Yatzy";
export const SITE_ORIGIN = "https://andeplane.github.io";
/** Where shared links lead: the web version of the game. */
export const SHARE_BASE = IN_APP ? `${SITE_ORIGIN}/demos/maxi-yatzy/` : null;

/** Where a link to the site leads, or null if `href` is not a link to the site. */
export function siteLink(href: string): string | null {
  return href === "/" || /^\/projects(\/|$)/.test(href) ? `${SITE_ORIGIN}${href}` : null;
}

function onClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!link) return;
  const href = link.getAttribute("href") ?? "";
  const site = siteLink(href);
  if (site) {
    event.preventDefault();
    // Capacitor opens any page outside the app in Safari.
    window.open(site, "_blank", "noopener");
    return;
  }
  if (link.target === "_blank" && new URL(link.href).origin === location.origin) {
    event.preventDefault();
    location.assign(link.href);
  }
}

/** Sets up the app shell; does nothing on the web. */
export function setupApp(): void {
  if (!IN_APP) return;
  document.documentElement.classList.add("in-app");
  document.addEventListener("click", onClick);
  // Hold, roll, landing, score and celebrations as light taps (effects/gameEvents.ts).
  onGameFx((event) => haptic(hapticFor(event)));
}

type HapticsModule = typeof import("@capacitor/haptics");
let haptics: Promise<HapticsModule | null> | null = null;

/** Plays a haptic in the app (Capacitor Haptics); nothing on the web. */
export function haptic(kind: HapticKind | null): void {
  if (!IN_APP || !kind) return;
  haptics ??= import("@capacitor/haptics").catch(() => null);
  void haptics
    .then((module) => {
      if (!module) return;
      const { Haptics, ImpactStyle, NotificationType } = module;
      if (kind === "selection") return Haptics.selectionChanged();
      if (kind === "success") return Haptics.notification({ type: NotificationType.Success });
      const style = kind === "heavy" ? ImpactStyle.Heavy : kind === "medium" ? ImpactStyle.Medium : ImpactStyle.Light;
      return Haptics.impact({ style });
    })
    .catch(() => {
      /* No haptics on this device. */
    });
}
