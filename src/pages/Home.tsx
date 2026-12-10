import ProfilePortrait from '@/components/ProfilePortrait'
import { Link } from 'react-router-dom'
import { useProjects } from '@/hooks/useProjects'
import { useBlogPosts } from '@/hooks/useBlogPosts'
import ProjectCard from '@/components/projects/ProjectCard'
import BlogCard from '@/components/blog/BlogCard'

// The homepage shows the top of the Featured order (src/content/featured.ts),
// the same list /projects opens with, so the two never disagree.
const FEATURED_COUNT = 6

export default function Home() {
  const projects = useProjects()
  const { posts } = useBlogPosts()
  const recentPosts = posts.slice(0, 3)

  return (
    <div>
      {/* Hero */}
      <section className="personal-intro personal-intro-home" style={{ paddingBottom: '3rem' }}>
        <ProfilePortrait priority />
        <div className="personal-intro-copy">
          <div style={{ display: 'inline-block', padding: '0.3em 0.8em', borderRadius: '20px', background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', fontSize: '0.8rem', color: 'var(--color-text-muted)', marginBottom: '1.5rem' }}>
            Vice President of Engineering at Cognite
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3.5rem)', fontWeight: 800, lineHeight: 1.15, letterSpacing: '-0.03em', color: '#fff', margin: '0 0 1.25rem' }}>
            Hi, I'm Anders Hafreager.
          </h1>
          <p style={{ fontSize: 'clamp(1.15rem, 2.2vw, 1.4rem)', color: 'var(--color-text)', maxWidth: '48ch', lineHeight: 1.5, margin: '0 0 1rem', fontWeight: 500 }}>
            I build physics simulations and interactive explanations that run in your browser, from molecular dynamics on WebGPU to a GPT made of water.
          </p>
          <p style={{ fontSize: '1.05rem', color: 'var(--color-text-muted)', maxWidth: '55ch', lineHeight: 1.7, margin: '0 0 2rem' }}>
            By day I'm Vice President of Engineering at <a href="https://www.cognite.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--color-accent-light)' }}>Cognite</a>, applying AI to industrial data. My PhD in computational physics from the University of Oslo shapes how I work: understand the problem, build a model, and test it against reality.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link
              to="/projects"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
                padding: '0.65rem 1.5rem', background: 'var(--color-accent)',
                color: '#fff', borderRadius: '8px', fontWeight: 600, fontSize: '0.95rem',
                textDecoration: 'none', transition: 'background 0.15s',
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--color-accent-hover)' }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'var(--color-accent)' }}
            >
              View Projects →
            </Link>
            <Link
              to="/about"
              style={{
                display: 'inline-flex', alignItems: 'center',
                padding: '0.65rem 1.5rem', background: 'transparent',
                color: 'var(--color-text)', border: '1px solid var(--color-border)',
                borderRadius: '8px', fontWeight: 500, fontSize: '0.95rem',
                textDecoration: 'none', transition: 'border-color 0.15s',
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)' }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)' }}
            >
              About me
            </Link>
          </div>
        </div>
      </section>

      {/* Featured Projects */}
      <section style={{ paddingBottom: '4rem', borderBottom: '1px solid var(--color-border)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '1rem', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>Featured projects</h2>
          <Link to="/projects" style={{ fontSize: '0.875rem', color: 'var(--color-accent-light)', whiteSpace: 'nowrap' }}>See all {projects.length} →</Link>
        </div>
        <div className="featured-grid">
          {projects.slice(0, FEATURED_COUNT).map((p, i) => <ProjectCard key={p.slug} project={p} eager={i < 3} />)}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '2rem' }}>
          <Link
            to="/projects"
            style={{
              padding: '0.65rem 1.5rem', border: '1px solid var(--color-border)', borderRadius: '8px',
              color: 'var(--color-text)', fontWeight: 500, fontSize: '0.95rem', textDecoration: 'none',
            }}
          >
            See all {projects.length} projects →
          </Link>
        </div>
      </section>

      {/* Recent Blog Posts */}
      {recentPosts.length > 0 && (
        <section style={{ paddingTop: '4rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '2rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>Recent Posts</h2>
            <Link to="/blog" style={{ fontSize: '0.875rem', color: 'var(--color-accent-light)' }}>View all →</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {recentPosts.map((post) => <BlogCard key={post.slug} post={post} />)}
          </div>
        </section>
      )}
    </div>
  )
}
