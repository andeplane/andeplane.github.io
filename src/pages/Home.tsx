import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import ProfilePortrait from '@/components/ProfilePortrait'
import ProjectCard, { ProjectImage } from '@/components/projects/ProjectCard'
import { useProjects } from '@/hooks/useProjects'
import { useBlogPosts } from '@/hooks/useBlogPosts'
import water from '@/content/projects/water-gpt'
import maps from '@/content/projects/world-statistics'
import light from '@/content/projects/constellation'
import './personal.css'

const reading = [
  'atomify-molecular-dynamics-for-the-rest-of-us',
  'fyrlysar-the-math-of-pointing-a-phone-at-a-lighthouse',
  'a-radio-you-tune-with-two-metal-plates',
]

export default function Home() {
  const projects = useProjects()
  const { posts } = useBlogPosts()

  return (
    <div className="personal-page">
      <section className="introduction" aria-labelledby="hello">
        <ProfilePortrait />
        <h1 id="hello">Hi, I’m Anders Hafreager.</h1>
        <div className="introduction-copy">
          <p className="lead">
            I’m VP of Engineering at Cognite, where I build high-performing teams.
            I led engineering for <a href="https://www.cognite.com/en/company/newsroom/introducing-cognite-atlas">Atlas AI</a>{' '}
            and now I’m working on <a href="https://www.cognite.com/en/company/newsroom/introducing-cognite-flows">Cognite Flows</a>.
          </p>
          <p>
            I’m also a computational physicist. During my master’s, I spent hours watching
            numbers scroll past in a terminal. I wanted to see the atoms move.
            That’s how Atomify started.
          </p>
          <p>
            Years later, I implemented a GPT as a water simulation. Ask it to add
            23 + 45 and the water flowing through the valves does the maths.
          </p>
          <div className="intro-actions">
            <a className="button-primary" href={water.liveUrl}>Try the Water GPT <ArrowUpRight /></a>
            <Link className="about-link" to="/about">About me <ArrowRight /></Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="featured">
        <div className="section-heading">
          <h2 id="featured">Three things I’ve built</h2>
          <Link to="/projects">All {projects.length} projects <ArrowRight /></Link>
        </div>
        <div className="featured-grid">
          {projects.slice(0, 3).map(project => (
            <ProjectCard key={project.slug} project={project} featured />
          ))}
        </div>
      </section>

      <section className="personal-section current-project" aria-labelledby="now">
        <div>
          <h2 id="now">What I’m working on</h2>
          <p>
            How many Norwegian words look familiar in Dutch? I’ve been
            mapping the words languages share. Pick a language, then tap a country
            to see the words behind the colours.
          </p>
          <p>
            That experiment grew into World Statistics, an atlas where you can
            also compare life expectancy and carbon emissions.
          </p>
          <a className="story-link" href={maps.liveUrl + '?stat=language-similarity&lang=nl&metric=similar&country=NO&detail=nb'}>
            Explore the language map <ArrowUpRight />
          </a>
        </div>
        <a className="story-picture" href={maps.liveUrl} aria-label="Open World Statistics">
          <ProjectImage project={maps} />
        </a>
      </section>

      <section className="personal-section interests-writing">
        <div>
          <h2>What makes me curious</h2>
          <p>
            I’ve played piano since I was a kid. I love the sound of a perfect fifth.
            What do those two notes <a href="/demos/interval-trainer/">look like as waves</a>?
          </p>
          <p>
            I follow those questions into <Link to="/interests/music">music</Link>,{' '}
            <Link to="/interests/physics">physics</Link> and{' '}
            <Link to="/interests/3d-rendering">3D graphics</Link>. Lately I’ve been
            exploring how <Link to="/interests/neural-operators">neural networks</Link>{' '}
            can learn the way heat spreads.
          </p>
        </div>
        <div>
          <h2>Selected writing</h2>
          <ul className="essay-list">
            {reading.map(slug => {
              const post = posts.find(item => item.slug === slug)
              return post && (
                <li key={slug}>
                  <Link to={`/blog/${slug}`}>{post.title} <ArrowRight /></Link>
                </li>
              )
            })}
          </ul>
          <Link className="story-link" to="/blog">All writing <ArrowRight /></Link>
        </div>
      </section>

      <section className="personal-section closing-story" aria-labelledby="starlight">
        <Link className="story-picture" to="/experiments/constellation" aria-label="Watch The light we leave">
          <ProjectImage project={light} />
        </Link>
        <div>
          <h2 id="starlight">The light we leave</h2>
          <p>
            I lost my brother in 2025. I made this story to help me process that
            loss and think about what family means to me.
          </p>
          <Link className="story-link" to="/experiments/constellation">Watch the story <ArrowRight /></Link>
        </div>
      </section>
    </div>
  )
}
