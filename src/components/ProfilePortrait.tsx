import { useState } from 'react'
import portrait360 from '@/assets/anders-hafreager-360.webp'
import portrait600 from '@/assets/anders-hafreager-600.webp'
import portrait900 from '@/assets/anders-hafreager-900.webp'

// The 2000×3000 original (anders-hafreager.jpg) stays in the repo as the
// master copy, but is never shipped: the portrait is drawn at most 300 px wide,
// so three WebP sizes (11–51 KB) cover every screen density.
export default function ProfilePortrait({ priority = false }: { priority?: boolean }) {
  const [badgeFailed, setBadgeFailed] = useState(false)
  return (
    <div className="personal-profile">
      <img
        className="personal-portrait"
        src={portrait600}
        srcSet={`${portrait360} 360w, ${portrait600} 600w, ${portrait900} 900w`}
        sizes="(max-width: 760px) 180px, 300px"
        alt="Anders Hafreager"
        width={600}
        height={900}
        fetchPriority={priority ? 'high' : 'auto'}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
      />
      {/* A third-party badge: when its host is slow or down, drop it instead of showing broken alt text. */}
      {!badgeFailed && (
        <a
          className="personal-profile-badge"
          href="https://user-badge.committers.top/norway_public/andeplane"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src="https://user-badge.committers.top/norway_public/andeplane.svg"
            alt="andeplane's committers.top ranking for public contributions in Norway"
            width={341}
            height={20}
            loading="lazy"
            onError={() => setBadgeFailed(true)}
          />
        </a>
      )}
    </div>
  )
}
