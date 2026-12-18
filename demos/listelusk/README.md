# Listelusk

Listelusk is a browser game by Anders Hafreager. The public game build lives in `game/`. Keep its relative paths and include the runtime assets when updating the snapshot. The build adds the guide from `guide.html`, `guide.css` and `guide.js` to the game page.

Run `npm ci` and `npm run build` from this directory to produce `dist/`. Serve that directory over HTTP for a standalone preview. The homepage build publishes it under `/demos/listelusk/` and adds the shared site tracker. The live demo uses Mixpanel to record anonymous usage statistics about page visits, first interaction, leaving the page and link clicks.

`starter/` builds the self-contained offline starter. The site serves its bytes as `listelusk-starter.txt` and the guide’s download link names the saved file `listelusk-starter.html`. If the browser retains the `.txt` extension, change it to `.html` and open the file in a browser. The downloaded starter works without a network connection.
