// Who made the game and the way on to the rest of the site: the name links to the
// main page, the second link to the other projects. Shown on the briefing, pause and
// result screens and on the first and last cards of the tutorial, never during play.
export function SiteCredit({className}:{className:string}) {
 return <p className={`site-credit ${className}`}><span>Made by <a href="/">Anders Hafreager</a></span> <span className="site-credit-dot" aria-hidden="true">·</span> <a href="/projects">See my other projects</a></p>;
}
