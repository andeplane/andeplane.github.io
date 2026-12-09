import { useEffect, useState } from 'react'
import { fallBackToOriginal, largeFor, videoFor } from '@/lib/thumbnail'

/**
 * The picture at the top of a project page: a 1600 px WebP instead of the
 * full-size original (often several MB), and a looping video instead of an
 * animated GIF. The lightbox still opens the original.
 */
export default function HeroPicture({ src, alt, portrait }: { src: string; alt: string; portrait?: boolean }) {
  const video = videoFor(src)
  // Decided after mount, so the pre-built HTML and the first client render agree.
  const [still, setStill] = useState(false)
  const [videoFailed, setVideoFailed] = useState(false)

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setStill(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  const style = { display: 'block', maxWidth: portrait ? '320px' : '100%', width: '100%', height: 'auto' }

  if (video && !still && !videoFailed) {
    return (
      <video
        src={video}
        poster={largeFor(src)}
        autoPlay
        muted
        loop
        playsInline
        aria-label={alt}
        onError={() => setVideoFailed(true)}
        style={style}
      />
    )
  }

  return (
    <img
      src={largeFor(src)}
      onError={fallBackToOriginal(src)}
      alt={alt}
      fetchPriority="high"
      decoding="async"
      style={style}
    />
  )
}
