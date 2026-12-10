# Beat Yahtzee for iPhone

The iOS app **Beat Yahtzee** is this game (Yahtzee by default, Maxi as the
second tab) in Capacitor 8's WKWebView. Its point is learning perfect play:
every Yahtzee hint is exact (the whole solved table is bundled, 1.2 MB). It is built from the same source as the web page with
`vite build --mode app` (base `/`, title "Beat Yahtzee"). Everything is
bundled in the app: the game, the 47 MB of Maxi hint data (`values/`, 887 gzip
shards), the Yahtzee table (`values/yahtzee.bin.gz`), the statistics bundle (`stats/`), the 3D dice and their textures. The
app makes no network requests and has no tracking. Links to the website
("Anders Hafreager", "See my other projects", the full rules on GitHub) open in
Safari. Games, the mistake alert setting and personal stats are saved on the
phone (WKWebView local storage of the app) and survive restarts; they are
separate from the browser's.

- Bundle identifier `com.andeplane.beatyahtzee`, version 1.0 (build 1).
- iOS 16.4 or later (the hint data is unpacked with `DecompressionStream` in a
  worker, available in WebKit from 16.4). iPhone and iPad, portrait and
  landscape.
- Native project: `web/ios/App/App.xcodeproj`, created with `npx cap add ios`
  (Swift Package Manager) and adapted: light appearance, light status bar text over a deep felt strip,
  no page bounce, the app icon and launch screen from `web/tools/app_icon.py`.
- Capacitor config: `web/capacitor.config.ts`. Haptics: `@capacitor/haptics`.

## Install it on your iPhone (on the Mac)

You need Xcode (the same version that builds Broadside works), Node 22 or later
and the phone's USB cable.

```sh
cd demos/yahtzee/web
npm ci
npm run ios:open
```

`ios:open` builds the app version into `web/dist-app`, copies it into the
native project (`cap sync ios`), sets the Swift package's iOS version and opens
`ios/App/App.xcodeproj` in Xcode. The first time, Xcode downloads Capacitor's
Swift package from GitHub, so the Mac needs the internet for that once.

In Xcode:

1. In the toolbar at the top, select the **App** scheme.
2. In the project navigator, click **App** (the blue project icon), select the
   **App** target, then **Signing & Capabilities**. Tick **Automatically manage
   signing** and choose your **Team** (your Apple ID; add it under Xcode →
   Settings → Accounts if the list is empty). If Xcode says the bundle
   identifier is not available, change it here to something of your own, such
   as `com.yourname.beatyahtzee`.
3. Connect the iPhone with the cable, unlock it and tap **Trust** if asked.
   Select the iPhone as the run destination in the toolbar.
4. Press **Run** (⌘R).

On the phone, the first time:

- **Developer Mode**: if iOS asks for it, open Settings → Privacy & Security →
  Developer Mode, turn it on and restart the phone, then Run again.
- **Untrusted developer**: with a free (personal) Apple ID team, open Settings
  → General → VPN & Device Management, tap your Apple ID under Developer App and
  **Trust** it. Apps signed by a free team stop opening after 7 days (run again
  from Xcode to renew); with the paid developer program they last a year.

After the first install the app runs without the Mac.

### Before the flight

Turn on Airplane Mode and open Beat Yahtzee:

1. In Yahtzee, roll and scratch Yahtzee on purpose: an alert "That cost …
   points" with the best move and **Undo** appears within a second. Do the
   same in Maxi (strike Maxi Yahtzee). This shows both bundled hint tables
   work offline.
2. Optional: switch to **Learning**; the badge must say "Exact" in Yahtzee
   and "Near-optimal" in Maxi (not "Provisional hints").
3. Optional: tap **Best move**; it marks the dice to hold or the box to fill,
   with "(expected …)" (not "rough estimate"), and does not move by itself.

## After changing the game

```sh
npm run ios:sync
```

Then Run again in Xcode. Gameplay lives in `web/src/`; there is no Swift game
code. `ios/App/App/SceneDelegate.swift` only hosts the web view (light
appearance, status bar, no bounce).

```sh
npm run ios:sim         # build, sync and run in a simulator
npm run ios:build:sim   # unsigned simulator build in ios/DerivedData, no Xcode window
```

Generated web bundles (`dist-app/`, `ios/App/App/public/`), generated configs,
DerivedData and personal Xcode settings are ignored by Git. The native project,
icon, launch screen and Swift package manifest are tracked. Xcode writes
`App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved` on the
first open; commit it to pin the Capacitor package, as Broadside does.

`python3 web/tools/app_icon.py --preview /tmp/icon.png` redraws the icon and
launch image and writes a sheet with the icon at 1024, 180, 60 and 40 px.

## What differs from the web page

`web/src/app.ts` decides it from the build mode:

- Title "Beat Yahtzee" (the web page stays "Maxi Yatzy").
- No usage statistics: the site's Mixpanel tracker is added only to the
  packaged web page by the site's build, never to the app, and
  `window.siteTrack?.()` is undefined there, so every call does nothing. The
  privacy line under the credits says so instead of the web page's Mixpanel
  sentence.
- The credit "Made by Anders Hafreager" and "See my other projects" stay; they
  and the home link open https://andeplane.github.io/ and
  https://andeplane.github.io/projects in Safari.
- Share makes a link to the web version of the game. Download log is hidden,
  and so are the Statistics view's data downloads (a download link would
  open the raw file in the app's only window, with no way back); the view
  links to the same page on the website instead, which opens in Safari.
- The worker gets the hint shards through the page (WKWebView serves the
  app's files through Capacitor's own URL scheme); if the worker cannot start,
  hints are computed on the page instead.
- No pinch zoom, no double-tap zoom, no text selection outside fields, no
  rubber-band scrolling of the whole page.

## Checked here, and not

Checked on Linux (no Xcode available there):

- `npx cap add ios` and `cap sync ios` run on Linux and produced the project.
- The app build in headless Chrome at 390×844, 320×568 and 844×390 with
  simulated safe areas, with every request not to the local preview server
  blocked: no request left the app, hints came from the bundled table, the
  mistake alert, Undo, summary and stats worked, site links went to
  andeplane.github.io outside the page (`APP=1 node web/tests/play-review.mjs`).
- The built bundle contains no fetch of an http(s) address; the only such
  strings are XML namespaces, a comment in three.js's shaders, React's error
  text and the links the player taps.

Not verified: compiling in Xcode, signing, installing, and anything on a real
iPhone or simulator: WKWebView rendering, the worker and `DecompressionStream`
under Capacitor's URL scheme, the 3D dice's performance, safe areas and
orientation changes on a device, haptics, the status bar, and storage
surviving app restarts.
