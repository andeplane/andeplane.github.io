import { Link } from 'react-router-dom'
import '@/features/neural-operators/research.css'

// The series' own list is demos/rockets/src/series.ts (a separate package).
// tests/content/space.test.ts keeps this copy in step with it.
export const SERIES_URL = '/demos/rockets/'
export const SERIES_PARTS = [
  {
    title: 'Why a rocket moves',
    chapters: [
      { slug: 'thrust', question: 'How do you push when there is nothing to push against?' },
      { slug: 'rocket-equation', question: 'Why is a rocket almost all propellant?' },
      { slug: 'combustion', question: 'Where does the exhaust speed come from?' },
      { slug: 'nozzle', question: 'Why is the nozzle shaped like a bell?' },
    ],
  },
  {
    title: 'Building an engine',
    chapters: [
      { slug: 'pumps', question: 'How do you force propellant into a chamber at hundreds of atmospheres?' },
      { slug: 'cycles', question: 'Where does the power for the pumps come from?' },
      { slug: 'cooling', question: "Why doesn't the engine melt?" },
      { slug: 'spacex-engines', question: 'What makes Merlin and Raptor what they are?' },
    ],
  },
  {
    title: 'Other ways to push',
    chapters: [
      { slug: 'solid-boosters', question: 'How does a rocket with no pumps and no valves work?' },
      { slug: 'space-engines', question: 'What changes when the engine only ever runs in vacuum?' },
    ],
  },
  {
    title: 'Getting to orbit',
    chapters: [
      { slug: 'staging', question: 'Why do rockets drop pieces of themselves?' },
      { slug: 'to-orbit', question: 'What does it take to stay up?' },
    ],
  },
]

export default function Space() {
  let number = 0
  return (
    <div className="no-root">
      <nav className="no-breadcrumb" aria-label="Breadcrumb">
        <Link to="/interests">Interests</Link><span aria-hidden="true">/</span><span aria-current="page">Space</span>
      </nav>
      <header className="mb-10">
        <p className="no-eyebrow">Rockets, engines & getting to orbit</p>
        <h1 className="no-page-title">Space</h1>
        <p className="no-lead">I am very interested in space and space travel, and I wanted to understand the machines properly.</p>
      </header>

      <section className="no-article" aria-labelledby="space-series">
        <h2 id="space-series">To Orbit: how rockets work, from first principles</h2>
        <p>A rocket is easy to describe and hard to understand. It throws mass backward and goes forward. From that one sentence to a vehicle that reaches orbit there is a long chain of reasons: why it is nearly all propellant, why the nozzle is a bell, why the pumps need the power of a small power station, why the chamber does not melt.</p>
        <p><strong>To Orbit</strong> is how I am learning that chain: twelve chapters, each built around one question and experiments you run yourself. You guess first, then try it. The equation comes last. Real-engine figures come from NASA reports and the builders' own documents, and each simulation says what it leaves out.</p>
        <p><a href={SERIES_URL}>Open To Orbit ↗</a></p>
      </section>

      <section className="no-article mt-12" aria-labelledby="space-path">
        <h2 id="space-path">The path</h2>
        {SERIES_PARTS.map((part) => (
          <div key={part.title}>
            <h3>{part.title}</h3>
            <ol start={number + 1}>
              {part.chapters.map((chapter) => {
                number += 1
                return <li key={chapter.slug}><a href={`${SERIES_URL}${chapter.slug}/`}>{chapter.question}</a></li>
              })}
            </ol>
          </div>
        ))}
        <p>Later, I want to add landing and reuse, moving between orbits, and re-entry.</p>
      </section>

      <section className="no-article mt-12" aria-labelledby="space-more">
        <h2 id="space-more">Other things about space on this site</h2>
        <p>In <Link to="/projects/tidal-locking">Tidal Locking</Link>, a soft moon made of point masses and springs ends up showing one face to its planet, with nothing in the code that tells it to. <Link to="/projects/lunarlander">Lunar Explorer</Link> is a Moon you can fly over, built from procedural terrain. The <Link to="/projects/special-relativity-travel">Relativistic Space Travel Simulator</Link> shows what a journey to another star costs in time and fuel when you take special relativity seriously.</p>
        <p>The rocket series is also <Link to="/interests/physics">physics</Link>: momentum, gas dynamics, heat transfer and orbital mechanics, one after the other.</p>
      </section>
    </div>
  )
}
