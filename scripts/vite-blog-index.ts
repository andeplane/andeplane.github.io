import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { parseFrontmatter } from '../src/lib/frontmatter'

const ID = 'virtual:blog-index'
const RESOLVED = '\0' + ID

/**
 * `virtual:blog-index`: the front matter of every post in src/content/blog,
 * read at build time. Lists (Home, /blog) import this instead of downloading
 * the full text of every post just to show their titles; a post's body is
 * still loaded on its own page.
 */
export function blogIndex(blogDir: string): Plugin {
  const files = () => readdirSync(blogDir).filter((f) => f.endsWith('.md'))
  return {
    name: 'blog-index',
    resolveId: (id) => (id === ID ? RESOLVED : undefined),
    load(id) {
      if (id !== RESOLVED) return
      const posts = files().map((file) => {
        const path = join(blogDir, file)
        this.addWatchFile(path)
        const { data } = parseFrontmatter<Record<string, unknown>>(readFileSync(path, 'utf8'))
        return {
          slug: file.replace(/\.md$/, ''),
          title: typeof data.title === 'string' ? data.title : 'Untitled',
          date: typeof data.date === 'string' ? data.date : '',
          description: typeof data.description === 'string' ? data.description : '',
          tags: Array.isArray(data.tags) ? data.tags : [],
        }
      })
      posts.sort((a, b) => b.date.localeCompare(a.date))
      return `export default ${JSON.stringify(posts)}`
    },
    configureServer(server) {
      // A post added or removed while the dev server runs changes the list.
      const refresh = (path: string) => {
        if (!path.startsWith(blogDir) || !path.endsWith('.md')) return
        const mod = server.moduleGraph.getModuleById(RESOLVED)
        if (mod) server.reloadModule(mod)
      }
      server.watcher.on('add', refresh)
      server.watcher.on('unlink', refresh)
    },
  }
}
