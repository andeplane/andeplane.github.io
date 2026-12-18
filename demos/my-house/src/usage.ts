export const entered = (touch: boolean) => window.siteTrack?.('Walk Started', { controls: touch ? 'touch' : 'desktop' })
export const storyOpened = () => window.siteTrack?.('Story Opened')
export const upstairs = () => window.siteTrack?.('Upper Floor Reached')
