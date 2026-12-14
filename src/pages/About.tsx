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
        </div>
      </header>

      <section>
        <h2>Leading teams at Cognite</h2>
        <p>
          I’ve led teams working on 3D graphics, industrial data integration and{' '}
          <a href="https://hub.cognite.com/events/cognite-product-tour-2023-63">data modelling</a>.
          One way to explain the problem is to imagine standing in front of a pump.
          You can point at it. Now find that same pump in a 3D model, a maintenance
          system and a set of sensor readings. It might have a different name in each.
        </p>
        <p>
          I want the engineer to be able to pick the pump in the model and see what
          happened to it. That’s the kind of question I like to bring to a team.
          It gives us a way to tell whether the software we’re building, including
          the AI we put into it, helps someone do their job.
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
