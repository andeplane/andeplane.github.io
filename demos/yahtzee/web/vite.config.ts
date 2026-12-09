import { defineConfig, type Plugin } from "vite";

/** The iOS app (mode "app", see capacitor.config.ts): its own title, no zooming. */
const appShell = (): Plugin => ({
  name: "beat-yahtzee-app-shell",
  transformIndexHtml: (html) =>
    html
      .replace(/<title>[^<]*<\/title>/, "<title>Beat Yahtzee</title>")
      .replace(
        /content="width=device-width, initial-scale=1.0, viewport-fit=cover"/,
        'content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"',
      ),
});

export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH || "/",
  esbuild: { jsx: "automatic" },
  plugins: mode === "app" ? [appShell()] : [],
}));
