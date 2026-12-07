import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CATEGORIES } from "./engine";
import { SiteCredit } from "./SiteCredit";
import "./styles.css";

/** Placeholder page until the game interface is built on the engine. */
function App() {
  return (
    <main className="page">
      <a className="home-link" href="/">
        ← Anders Hafreager
      </a>
      <h1>Maxi Yatzy</h1>
      <p>Six dice, twenty boxes and saved rolls. The game is coming soon.</p>
      <ul>
        {CATEGORIES.map((category) => (
          <li key={category.id}>{category.name}</li>
        ))}
      </ul>
      <SiteCredit />
    </main>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
