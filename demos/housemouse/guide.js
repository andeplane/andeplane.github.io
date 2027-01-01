const menu = document.querySelector('#menu')
const extras = document.querySelector('#housemouse-title-extras')
const trigger = document.querySelector('#housemouse-customize-trigger')
const guide = document.querySelector('#housemouse-customize')
const close = document.querySelector('#housemouse-customize-close')
const copy = document.querySelector('#housemouse-copy-prompt')
const prompt = document.querySelector('#housemouse-prompt')
const copyStatus = document.querySelector('#housemouse-copy-status')
const desktop = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 960px) and (min-height: 540px)')
const guideHash = '#customize'

menu.querySelector('.intro').append(extras)
menu.querySelector('#story').before(document.querySelector('#housemouse-compact-story'))
extras.hidden = false

let previousHash = ''
let pointerStartedOutside = false

function titleVisible() {
  return !menu.hidden && menu.dataset.state === 'home'
}

function replaceHash(hash) {
  const url = new URL(location.href)
  url.hash = hash
  history.replaceState(history.state, '', url)
}

function openGuide() {
  if (!desktop.matches || !titleVisible() || document.querySelector('dialog[open]')) return

  previousHash = location.hash === guideHash ? '' : location.hash
  pointerStartedOutside = false
  copyStatus.textContent = ''
  guide.showModal()
  guide.scrollTop = 0
  if (location.hash !== guideHash) replaceHash(guideHash)
}

function syncHash() {
  if (location.hash !== guideHash) {
    if (guide.open) guide.close()
  } else if (titleVisible()) {
    openGuide()
  } else {
    replaceHash('')
  }
}

function isOutside(event) {
  if (event.target !== guide) return false

  const { left, right, top, bottom } = guide.getBoundingClientRect()
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
}

trigger.addEventListener('click', openGuide)
close.addEventListener('click', () => guide.close())
guide.addEventListener('pointerdown', (event) => {
  pointerStartedOutside = isOutside(event)
})
guide.addEventListener('click', (event) => {
  if (pointerStartedOutside && isOutside(event)) guide.close()
  pointerStartedOutside = false
})
guide.addEventListener('close', () => {
  if (location.hash === guideHash) replaceHash(previousHash)
  if (desktop.matches && titleVisible()) trigger.focus({ preventScroll: true })
})

copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(prompt.textContent.trim())
    copyStatus.textContent = 'Prompt copied.'
  } catch {
    prompt.focus()
    const range = document.createRange()
    range.selectNodeContents(prompt)
    const selection = window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    copyStatus.textContent = 'Press Ctrl+C or ⌘C to copy the selected prompt.'
  }
})

desktop.addEventListener('change', () => {
  if (!desktop.matches && guide.open) guide.close()
  if (desktop.matches) syncHash()
})
window.addEventListener('hashchange', syncHash)

new MutationObserver(() => {
  if (titleVisible()) return
  if (guide.open) guide.close()
  if (location.hash === guideHash) replaceHash('')
}).observe(menu, { attributes: true, attributeFilter: ['data-state', 'hidden'] })

syncHash()
