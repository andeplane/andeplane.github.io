import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { projectCaptions } from '@/content/projectCaptions'
import { fallBackToOriginal, thumbnailFor, THUMB_HEIGHT, THUMB_WIDTH } from '@/lib/thumbnail'
import type { ProjectMeta } from '@/types'
import './project-card.css'

type Props = { project: ProjectMeta; featured?: boolean; grouped?: boolean }

export function ProjectImage({ project, eager = false }: { project: ProjectMeta; eager?: boolean }) {
  if (!project.screenshot) return null
  return (
    <img
      className={project.portrait ? 'project-image portrait' : 'project-image'}
      src={thumbnailFor(project.screenshot)}
      onError={fallBackToOriginal(project.screenshot)}
      alt=""
      width={THUMB_WIDTH}
      height={THUMB_HEIGHT}
      decoding="async"
      loading={eager ? 'eager' : 'lazy'}
    />
  )
}

export default function ProjectCard({ project, featured, grouped }: Props) {
  const { title, slug, liveUrl } = project
  const Heading = featured || grouped ? 'h3' : 'h2'
  const detail = '/projects/' + slug
  const caption = projectCaptions[slug] ?? project.description
  const story = featured && slug === 'atomify'
    ? '/blog/atomify-molecular-dynamics-for-the-rest-of-us'
    : detail

  return (
    <article className="project-card">
      <Link className="project-overview" to={detail}>
        <ProjectImage project={project} eager={featured} />
        <Heading>{title}</Heading>
        <p>{caption}</p>
      </Link>
      <div className="project-actions">
        {liveUrl && (
          <a href={liveUrl} aria-label={`Try it · ${title}`}>
            Try it <ArrowUpRight />
          </a>
        )}
        <Link to={story} aria-label={featured ? `How I built it · ${title}` : `Details about ${title}`}>
          {featured ? 'How I built it' : 'Details'} <ArrowRight />
        </Link>
      </div>
    </article>
  )
}
