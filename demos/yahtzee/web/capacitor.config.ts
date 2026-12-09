import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The iOS app "Beat Yahtzee": the web game built with `vite build --mode app`
 * (base "/", in-app title, no site tracker) into dist-app/, bundled in the app
 * with all hint data, so it plays fully offline. See ../IOS.md.
 */
const config: CapacitorConfig = {
  appId: "com.andeplane.beatyahtzee",
  appName: "Beat Yahtzee",
  webDir: "dist-app",
  // The table green of the launch screen, until the page has painted.
  backgroundColor: "#164b3d",
  loggingBehavior: "none",
  ios: {
    path: "ios",
    contentInset: "never",
    // The page scrolls (score card under the dice); bouncing is turned off natively.
    scrollEnabled: true,
    zoomEnabled: false,
    allowsLinkPreview: false,
    preferredContentMode: "mobile",
    backgroundColor: "#164b3d",
  },
};

export default config;
