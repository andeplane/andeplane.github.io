# Housemouse

Housemouse is a browser game by Anders Hafreager. The source and house customization instructions live in the [Housemouse repository](https://github.com/andeplane/housemouse). This directory packages a production snapshot for the homepage.

To update the snapshot, follow the standalone repository’s setup instructions and run `npm run build` there. Replace the contents of `game/` with the contents of that build’s `dist/`, keeping the relative asset paths and bundled notices. The homepage build copies the checked-in snapshot and adds the guide from `guide.html`, `guide.css` and `guide.js`.

Run `npm ci` and `npm run build` from this directory to produce `dist/`. Serve that directory over HTTP for a standalone preview. The homepage build publishes it under `/demos/housemouse/` and adds the shared site tracker. The live demo uses Mixpanel to record anonymous usage statistics about page visits, first interaction, leaving the page and link clicks.
