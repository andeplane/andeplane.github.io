import { Link } from 'react-router-dom'
import ProfilePortrait from '@/components/ProfilePortrait'
import './personal.css'

export default function About() {
  return (
    <article className="personal-page biography">
      <header className="introduction">
        <ProfilePortrait />
        <h1>About me</h1>
        <div className="introduction-copy">
          <p className="lead">
            I’m Anders Hafreager, a computational physicist and VP of Engineering
            at <a href="https://www.cognite.com/">Cognite</a> in Oslo.
          </p>
          <p>
            I build high-performing teams. When ChatGPT came out, I started leading
            engineering for what became <a href="https://www.cognite.com/en/company/newsroom/introducing-cognite-atlas">Cognite Atlas AI</a>.
            It lets engineers build AI agents that work with their industrial data.
          </p>
          <p>
            Now I’m working on <a href="https://www.cognite.com/en/company/newsroom/introducing-cognite-flows">Cognite Flows</a>,
            which brings those agents, live data and apps together in one workspace.
          </p>
          <p>
            I’ve also led teams working on 3D graphics, industrial data integration and{' '}
            <a href="https://hub.cognite.com/events/cognite-product-tour-2023-63">data modelling</a>.
          </p>
        </div>
      </header>

      <section>
        <h2>Computational physics</h2>
        <p>
          For my PhD at the University of Oslo, I studied how fluids move through
          tiny pores. I could fill a file with the positions of every atom and
          still struggle to tell what the fluid was doing. Then I’d draw the
          atoms and watch them move.
        </p>
        <p>
          I started <Link to="/projects/atomify">Atomify</Link> during my master’s.
          I kept coming back to it throughout my PhD and eventually moved it into
          the browser so students could run a simulation without installing anything.
        </p>
      </section>

      <section>
        <h2>Outside work</h2>
        <p>
          I live in Nydalen in Oslo with my girlfriend Ingrid and my son Ludwig.
          We go hiking, I play piano and a little guitar, and I can lose an evening
          rearranging a factory in Factorio.
        </p>
        <p>
          I’d love to play <em>Shine On You Crazy Diamond</em> beautifully one day.
          In the meantime I’ve been <Link to="/interests/music">training my ear</Link> and
          trying to work out <Link to="/blog/a-hole-in-a-tube-is-not-a-leak-coefficient">what
          happens when you open a hole in a flute</Link>.
        </p>
      </section>
    </article>
  )
}
