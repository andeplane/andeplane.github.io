export interface ProjectMeta {
  slug: string
  title: string
  /** When the project started (YYYY-MM-DD). Used by "Newest first" on /projects. */
  date: string
  description: string
  longDescription: string
  tags: string[]
  liveUrl?: string
  repoUrl?: string
  screenshot?: string
  screenshotAlt?: string
  screenshots?: {
    src: string
    alt: string
    caption: string
    width: number
    height: number
  }[]
  screenshotsNote?: string
  screenshotsTitle?: string
  portrait?: boolean
  /** The paper a project explains, linked from its page. */
  paper?: {
    title: string
    citation: string
    url: string
  }
}

export interface BlogPostMeta {
  slug: string
  title: string
  date: string
  description: string
  tags: string[]
}
