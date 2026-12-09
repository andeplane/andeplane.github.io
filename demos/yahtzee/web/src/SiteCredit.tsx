import { IN_APP } from "./app.ts";

/** Who made this, where the rest of the site is, and what the page records: the last lines of every view. */
export function SiteCredit() {
  return (
    <footer className="site-credit-block">
      <div className="site-credit">
        <span>
          Made by <a href="/">Anders Hafreager</a>
        </span>
        <a href="/projects">See my other projects</a>
      </div>
      {IN_APP ? (
        // The app has no tracker (the site's tracker is added only to the web page).
        <p className="usage-note">
          <b>Privacy:</b> this app records no usage statistics and sends nothing anywhere. Your games and your stats
          are saved only on this device. The links above open the website in Safari.
        </p>
      ) : (
      <p className="usage-note">
        <b>Usage statistics:</b> this page records anonymous usage statistics with{" "}
        <a href="https://mixpanel.com/" rel="noreferrer">
          Mixpanel
        </a>
        : when it is opened and for how long, which view you open, links you follow, and game events (a game started,
        finished with its score, shared or downloaded, whether Learning or Best move was used, the mistake alert
        setting and whether a decision was taken back after an alert), and which example game you replay from the
        statistics. Mixpanel also
        gets your browser and device type, the page address, the page you came from and, from your IP address,
        roughly where you are, and tells visits apart by a random ID kept in this browser. Your game itself is saved
        only in this browser.
      </p>
      )}
    </footer>
  );
}
