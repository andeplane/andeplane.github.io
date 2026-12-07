import { SiteCredit } from "./SiteCredit.tsx";

/** Placeholder until the native solver's simulations are published. */
export default function StatisticsPage() {
  return (
    <main className="statistics">
      <h1>Statistics</h1>
      <section className="coming-soon" aria-label="Coming soon">
        <p className="coming-soon-title">Coming soon: one million simulated games</p>
        <p>
          When the exact solver is finished, this page will show one million games played with the optimal strategy:
          the distribution of final scores, how often the bonus and Maxi Yatzy come, how many rolls are saved and when
          they are spent. Nothing is shown here until those numbers exist.
        </p>
        <p>
          Meanwhile you can <a href="./">play a game</a> or read <a href="?view=theory">how the game is solved</a>.
        </p>
      </section>
      <SiteCredit />
    </main>
  );
}
