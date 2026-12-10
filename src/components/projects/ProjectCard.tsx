import { Link } from 'react-router-dom'
import Tag from '@/components/ui/Tag'
import type { ProjectMeta } from '@/types'
import { fallBackToOriginal, thumbnailFor, THUMB_HEIGHT, THUMB_WIDTH } from '@/lib/thumbnail'

interface Props {
  project: ProjectMeta
  /** Load the thumbnail right away (cards on the first screen). */
  eager?: boolean
}

export default function ProjectCard({ project, eager = false }: Props) {
  return (
    <Link
      to={`/projects/${project.slug}`}
      style={{ textDecoration: 'none' }}
    >
      <article
        style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: '12px',
          overflow: 'hidden',
          transition: 'border-color 0.2s, transform 0.2s',
          cursor: 'pointer',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-accent)'
          ;(e.currentTarget as HTMLElement).style.transform = 'translateY(-2px)'
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = 'var(--color-border)'
          ;(e.currentTarget as HTMLElement).style.transform = 'translateY(0)'
        }}
      >
        {project.screenshot && (
          <div style={{
            aspectRatio: '16/9',
            overflow: 'hidden',
            background: 'var(--color-surface-2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <img
              src={thumbnailFor(project.screenshot)}
              onError={fallBackToOriginal(project.screenshot)}
              alt={`${project.title} preview`}
              width={THUMB_WIDTH}
              height={THUMB_HEIGHT}
              decoding="async"
              style={{
                width: '100%',
                height: '100%',
                objectFit: project.portrait ? 'contain' : 'cover',
                padding: project.portrait ? '0.5rem' : 0,
              }}
              loading={eager ? 'eager' : 'lazy'}
            />
          </div>
        )}
        {!project.screenshot && (
          <div
            style={{
              aspectRatio: '16/9',
              background: 'linear-gradient(135deg, var(--color-surface-2) 0%, #1e1e2e 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '2rem',
            }}
          >
            ⬡
          </div>
        )}

        {/* Title, description, and tags are clamped to fixed line counts so
            every card is the same height regardless of content length. */}
        <div style={{ padding: '1.25rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <h3 style={{
            margin: 0, fontSize: '1.05rem', fontWeight: 700, color: '#fff',
            lineHeight: 1.35, minHeight: '2.7em', display: '-webkit-box',
            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {project.title}
          </h3>
          <p style={{
            margin: 0, fontSize: '0.875rem', color: 'var(--color-text-muted)',
            lineHeight: 1.6, minHeight: '4.8em', display: '-webkit-box',
            WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden',
          }}>
            {project.description}
          </p>
          <div style={{
            display: 'flex', flexWrap: 'wrap', gap: '0.375rem', marginTop: 'auto',
            height: '1.8rem', alignItems: 'flex-start', alignContent: 'flex-start', overflow: 'hidden',
          }}>
            {project.tags.slice(0, 4).map((tag) => (
              <Tag key={tag} label={tag} />
            ))}
          </div>
        </div>
      </article>
    </Link>
  )
}
