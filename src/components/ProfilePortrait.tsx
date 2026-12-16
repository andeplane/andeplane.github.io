import { Trophy } from 'lucide-react'
import portrait360 from '@/assets/anders-hafreager-360.webp'
import portrait600 from '@/assets/anders-hafreager-600.webp'
import portrait900 from '@/assets/anders-hafreager-900.webp'

export default function ProfilePortrait() {
  return (
    <div className="personal-profile">
      <img
        className="personal-portrait"
        src={portrait600}
        srcSet={`${portrait360} 360w, ${portrait600} 600w, ${portrait900} 900w`}
        sizes="(max-width: 45rem) 80px, 230px"
        alt="Anders Hafreager"
        width={600}
        height={900}
        fetchPriority="high"
        decoding="async"
      />
      <a
        className="personal-profile-badge"
        href="https://committers.top/norway_public#andeplane"
        title="Ranked #1 in Norway for public GitHub contributions on committers.top in December 2026"
      >
        <strong><Trophy aria-hidden="true" />#1 in Norway</strong>
        <span>Public GitHub contributions</span>
      </a>
    </div>
  )
}
