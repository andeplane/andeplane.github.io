import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { router } from '@/router'
import { startAnalytics } from '@/lib/mixpanel'

void startAnalytics(router)

const root = document.getElementById('root')!
const app = (
  <StrictMode>
    <App />
  </StrictMode>
)

// Main pages ship pre-built HTML (src/entry-server.tsx), marked with the path
// it was built for. It is built without a query string, so a filtered address
// such as /projects?q=water, or HTML served for another path (404.html), is
// drawn fresh instead of hydrated, which would only mismatch.
const builtFor = root.dataset.prerendered
const here = location.pathname.replace(/\/+$/, '') || '/'
if (builtFor === here && !location.search) {
  hydrateRoot(root, app)
} else {
  root.replaceChildren()
  createRoot(root).render(app)
}
