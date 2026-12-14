import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

export default function Footer() {
  const { pathname } = useLocation()
  const personal = pathname === '/' || /^\/about\/?$/.test(pathname)

  return (
    <footer className="site-footer">
      {personal && (
        <div className="contact">
          <h2>Get in touch</h2>
          <p>What did you try? I’d love to hear what surprised you, or what you’d change.</p>
        </div>
      )}
      <div className="footer-links">
        <a href="https://github.com/andeplane">GitHub <ArrowUpRight /></a>
        <a href="https://www.linkedin.com/in/andershaf/">LinkedIn <ArrowUpRight /></a>
        {!personal && <Link to="/projects">Projects</Link>}
        {!personal && <Link to="/blog">Blog</Link>}
        <a href="/rss.xml">RSS</a>
        <span suppressHydrationWarning>© {new Date().getFullYear()} Anders Hafreager</span>
      </div>
    </footer>
  )
}
