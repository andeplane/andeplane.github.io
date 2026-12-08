import { useState, useEffect } from 'react'
import { parseFrontmatter } from '@/lib/frontmatter'
import type { BlogPostMeta } from '@/types'
import blogIndex from 'virtual:blog-index'

const rawModules = import.meta.glob('/src/content/blog/*.md', { query: '?raw', eager: false })

function slugFromPath(path: string): string {
  return path.split('/').pop()!.replace(/\.md$/, '')
}

/** Every post's front matter, newest first, read at build time (see scripts/vite-blog-index.ts). */
export function useBlogPosts(): { posts: BlogPostMeta[]; loading: boolean } {
  return { posts: blogIndex, loading: false }
}

export function useBlogPost(slug: string): { content: string; meta: BlogPostMeta | null; loading: boolean } {
  const [content, setContent] = useState('')
  const [meta, setMeta] = useState<BlogPostMeta | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    const entry = Object.entries(rawModules).find(([path]) => slugFromPath(path) === slug)
    if (!entry) {
      setLoading(false)
      return
    }

    const [path, load] = entry
    load().then((mod) => {
      if (!cancelled) {
        const m = mod as { default: string }
        const { data, content: body } = parseFrontmatter<Omit<BlogPostMeta, 'slug'>>(m.default)
        setMeta({
          slug: slugFromPath(path),
          title: data.title ?? 'Untitled',
          date: data.date ?? '',
          description: data.description ?? '',
          tags: data.tags ?? [],
        })
        setContent(body)
        setLoading(false)
      }
    })

    return () => { cancelled = true }
  }, [slug])

  return { content, meta, loading }
}
