import { chapters, slides, papers } from './slides.js'
import { draw } from './scenes.js'

const $ = (selector) => document.querySelector(selector)
const main = $('#stage'),
  art = $('canvas'),
  dialog = $('dialog'),
  panel = $('#panel')
const icons = {
  external: 'M6 18 18 6M6 6h12v12',
  back: 'M21 12H3m7-7-7 7 7 7',
  forward: 'M3 12H21m-7-7 7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l13 8-13 8z',
  replay: 'M4 10a8 8 0 1 1 1.4 7M4 4v6h6',
  book: 'M12 6Q7 3 2 5v15q5-2 10 0 5-2 10 0V5q-5-2-10 1v14',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  full: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  exit: 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
  close: 'M5 5l14 14M5 19 19 5',
  open: 'M5 12h14M12 5v14',
}
function icon(name) {
  return (
    '<svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (name === 'pause' ? 3 : 1.8) +
    '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icons[name] +
    '"/></svg>'
  )
}
document.querySelectorAll('[data-icon]').forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
const pad = (n) => String(n).padStart(2, '0')
const plain = (s) => s.replace('<br>', ' ').replace(/<[^>]+>/g, '')
let current = -1,
  time = 0,
  choice = 0,
  prevTime = 0,
  previousFocus
const motionPref = matchMedia('(prefers-reduced-motion: reduce)')
let paused = motionPref.matches
const context = art.getContext('2d')
const reducedTime = { reverse: 8, tree: 4, portrait: 7, memory: 4, crossings: 4, nudge: 2.25, freeze: 3.8 }
function paint() {
  const { id, light } = slides[current]
  draw(context, id, time, choice, light)
}
function fit() {
  const drawing = $('#art')
  drawing.style.height = ''
  main.classList.remove('compact', 'tight')
  const more = $('.more')
  if (more) {
    if (main.scrollHeight > main.clientHeight + 1) main.classList.add('tight')
    const collapse = main.scrollHeight > main.clientHeight + 1 && !!slides[current].end
    main.classList.toggle('compact', collapse)
    if (collapse) main.classList.remove('tight')
    more.innerHTML = icon('open') + (collapse ? ' Explanation &amp; sources' : ' Proof notes &amp; sources')
    // Reclaim any room left after folding a paragraph on a small phone.
    if (collapse && main.clientWidth < 550 && main.clientHeight > main.clientWidth) {
      const room = main.clientHeight - $('#copy').offsetHeight - $('#interact').offsetHeight - 38
      const ideal = Math.min(room, drawing.clientWidth * 0.76)
      if (ideal > drawing.clientHeight) drawing.style.height = ideal + 'px'
    }
  }
  size()
}
function size() {
  const scale = Math.min(window.devicePixelRatio || 1, 2)
  art.width = Math.max(1, Math.round(art.clientWidth * scale))
  art.height = Math.max(1, Math.round(art.clientHeight * scale))
  paint()
}
function frame(now) {
  if (!paused && !document.hidden && !dialog.open) {
    const elapsed = Math.min(0.08, (now - prevTime) / 1000)
    if (current === reverseIndex) {
      time = Math.min(13, Math.max(0, time + (choice ? -1 : 1) * elapsed))
      if (time === 13 || time === 0) setPaused(true)
    } else time += elapsed
    paint()
  }
  prevTime = now
  requestAnimationFrame(frame)
}
function setPaused(value) {
  paused = value
  const label = paused ? 'Play animation' : 'Pause animation'
  $('#motion').innerHTML = icon(paused ? 'play' : 'pause')
  $('#motion').setAttribute('aria-label', label)
  $('#motion').title = label + ' (P)'
}
const reverseIndex = slides.findIndex((s) => s.id === 'reverse')
function toggleMotion() {
  if (paused && current === reverseIndex && ((time === 0 && choice) || (time === 13 && !choice)))
    time = choice ? 13 : 0
  setPaused(!paused)
}
function showPanel(title, content) {
  previousFocus = document.activeElement
  $('#panel-title').textContent = title
  panel.innerHTML = content
  dialog.showModal()
  dialog.scrollTop = 0
}
function showContents() {
  const list = slides
    .map(
      ({ ch, title }, i) =>
        (slides[i - 1]?.ch !== ch ? '<h3 class="tag">' + chapters[ch] + '</h3>' : '') +
        '<button class="linkrow" data-go="' +
        i +
        '" ' +
        (i === current ? 'aria-current="page"' : '') +
        '><span>' +
        pad(i + 1) +
        '</span>' +
        plain(title) +
        '</button>',
    )
    .join('')
  showPanel(
    'Contents',
    list +
      '<p class="small">Swipe or use arrow keys to move. F toggles full screen, P pauses, R replays and C opens contents. Open the notes on any lesson for details and a link into the study guide.</p>' +
      '<div class="sources"><a href="/projects/ergodicity/">Project page ' +
      icon('external') +
      '</a><a href="guide.pdf" target="_blank">Study guide ' +
      icon('external') +
      '</a><a href="/projects">See my other projects ' +
      icon('external') +
      '</a></div>' +
      '<p class="small">Made by Anders Hafreager. The published site uses Mixpanel for anonymous usage statistics covering page views, time on the page, interactions, slide visits and link clicks.</p>',
  )
  panel.querySelectorAll('[data-go]').forEach(
    (b) =>
      (b.onclick = () => {
        dialog.close()
        show(+b.dataset.go)
      }),
  )
  const active = panel.querySelector('[aria-current]')
  if (current > 4) active.scrollIntoView({ block: 'center' })
}
function notes() {
  const s = slides[current]
  const links = (s.refs || [])
    .map(
      (k) =>
        '<a href="https://arxiv.org/pdf/' +
        papers[k][1] +
        '" target="_blank" rel="noopener">' +
        papers[k][0] +
        ' ' +
        icon('external') +
        '</a>',
    )
    .join('')
  const lead = main.classList.contains('compact') ? '<p>' + s.end + '</p>' : ''
  showPanel(
    plain(s.title),
    lead +
      '<p>' +
      s.note +
      '</p><div class="sources"><a href="guide.pdf#page=' +
      s.page +
      '" target="_blank">Study guide · p. ' +
      s.page +
      ' ' +
      icon('external') +
      '</a>' +
      links +
      '</div>',
  )
}
function controls(config) {
  const root = $('#interact')
  root.replaceChildren()
  choice = 0
  if (!config) return
  const [type, label, low, high, initial, unit, divisor = 1] = config
  if (type === 'range') {
    root.innerHTML =
      '<label class="adjust">' +
      label +
      '<input type="range" min="' +
      low +
      '" max="' +
      high +
      '" value="' +
      initial +
      '"><output></output></label>'
    const input = root.querySelector('input')
    input.oninput = () => {
      choice = Number(input.value) / divisor
      root.querySelector('output').textContent = choice + unit
      input.setAttribute('aria-valuetext', choice + unit)
      paint()
    }
    input.oninput()
  } else if (type === 'action') {
    const b = document.createElement('button')
    b.className = 'chip action'
    b.textContent = label
    b.onclick = () => {
      if (!choice && time < 0.01) time = 13
      choice = 1 - choice
      b.textContent = choice ? low : label
      setPaused(false)
      paint()
    }
    root.append(b)
  } else {
    const options = config.slice(1)
    if (typeof options.at(-1) === 'number') choice = options.pop()
    options.forEach((name, i) => {
      const b = document.createElement('button')
      b.textContent = name
      b.className = 'chip'
      b.setAttribute('aria-pressed', i === choice)
      b.onclick = () => {
        choice = i
        Array.from(root.children).forEach((child, j) => child.setAttribute('aria-pressed', j === i))
        paint()
      }
      root.append(b)
    })
  }
}
function show(index) {
  if (index < 0 || index >= slides.length) return
  if (current === reverseIndex && ((time === 13 && !choice) || (time === 0 && choice)))
    setPaused(motionPref.matches)
  current = index
  const s = slides[current]
  time = paused ? (reducedTime[s.id] ?? 1.52) : s.id === 'gas' ? 1 : 0
  document.body.className = current === 0 ? 'cover' : s.light ? 'light' : ''
  document.body.dataset.ch = s.ch
  const end = current === slides.length - 1
  const copy = $('#copy')
  copy.innerHTML =
    '<div class="eyebrow">' +
    s.label +
    '</div><h1>' +
    s.title +
    '</h1><p>' +
    s.body +
    '</p>' +
    (s.formula ? '<div class="formula">' + s.formula + '</div>' : '') +
    (s.end ? '<p class="detail">' + s.end + '</p>' : '') +
    (current === 0
      ? '<button class="cta">Start the walkthrough ' + icon('forward') + '</button>'
      : '<button class="more">' + icon('open') + ' Proof notes &amp; sources</button>') +
    (end
      ? '<div class="endlinks"><a href="/projects">See my other projects ' +
        icon('external') +
        '</a><a href="/projects/ergodicity/">Project page ' +
        icon('external') +
        '</a></div>'
      : '')
  if (current === 0) $('.cta').onclick = () => show(1)
  else $('.more').onclick = notes
  art.setAttribute('aria-label', s.alt)
  controls(s.control)
  $('#position').innerHTML = '<b>' + pad(index + 1) + '</b> / ' + slides.length
  $('#group').textContent = chapters[s.ch]
  $('#meter').innerHTML = slides
    .map(
      (item, i) =>
        '<span class="mark ' +
        (i < index ? 'done' : i === index ? 'here' : '') +
        (i && item.ch !== slides[i - 1].ch ? ' boundary' : '') +
        '"></span>',
    )
    .join('')
  $('#prev').disabled = index === 0
  $('#next').innerHTML = icon(end ? 'replay' : 'forward')
  $('#next').setAttribute('aria-label', end ? 'Back to start' : 'Next slide')
  $('#next').title = end ? 'Back to start' : 'Next slide (→)'
  $('#announce').textContent = 'Slide ' + (index + 1) + ' of ' + slides.length + '. ' + plain(s.title)
  main.classList.remove('enter')
  main.scrollTop = 0
  fit()
  main.classList.add('enter')
  history.replaceState(null, '', '#' + (index + 1))
  window.siteTrack?.('Slide Viewed', { slide: index + 1, chapter: s.ch })
}
function hashIndex() {
  const id = location.hash.slice(1)
  const idx = slides.findIndex((s) => s.id === id)
  return idx >= 0 ? idx : /^\d+$/.test(id) ? Math.max(0, Math.min(slides.length - 1, Number(id) - 1)) : 0
}
function full() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
  else document.documentElement.requestFullscreen().catch(() => {})
}
$('#fullscreen').hidden = !document.fullscreenEnabled
$('#fullscreen').onclick = full
document.addEventListener('fullscreenchange', () => {
  $('#fullscreen').innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')
  $('#fullscreen').setAttribute(
    'aria-label',
    document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen',
  )
})
$('#motion').onclick = toggleMotion
$('#reset').onclick = () => {
  setPaused(motionPref.matches)
  show(current)
}
$('#prev').onclick = () => show(current - 1)
$('#next').onclick = () => show((current + 1) % slides.length)
$('#group').onclick = $('#chapters').onclick = showContents
dialog.onclick = (e) => {
  const r = dialog.getBoundingClientRect()
  if (
    e.target === dialog &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    dialog.close()
}
dialog.onclose = () => {
  if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || dialog.open) return
  const key = e.key.toLowerCase()
  if (e.target.matches('input') && !['p', 'f', 'c', 'r'].includes(key)) return
  if (e.target.closest('button,a') && ['enter', ' '].includes(key)) return
  if (['arrowright', 'pagedown', ' ', 'enter'].includes(key)) show(current + 1)
  else if (['arrowleft', 'pageup', 'backspace'].includes(key)) show(current - 1)
  else if (['arrowdown', 'arrowup'].includes(key) && main.scrollHeight <= main.clientHeight + 1)
    show(current + (key === 'arrowdown' ? 1 : -1))
  else if (key === 'home') show(0)
  else if (key === 'end') show(slides.length - 1)
  else if (key === 'f' && document.fullscreenEnabled) full()
  else if (key === 'p') toggleMotion()
  else if (key === 'c') showContents()
  else if (key === 'r') $('#reset').click()
  else return
  e.preventDefault()
})
let start,
  skipClick = 0
main.addEventListener(
  'touchstart',
  (e) => {
    start = e.touches.length === 1 && !e.target.closest('a,button,label,input') ? e.touches[0] : null
  },
  { passive: true },
)
main.addEventListener(
  'touchend',
  (e) => {
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.clientX,
      dy = e.changedTouches[0].clientY - start.clientY
    start = null
    if (Math.abs(dx) > 45 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
      skipClick = performance.now() + 420
      show(current + (dx > 0 ? -1 : 1))
    }
  },
  { passive: true },
)
main.onclick = (e) => {
  if (
    performance.now() < skipClick ||
    e.target.closest('a,button,label,input,figcaption') ||
    window.getSelection().toString()
  )
    return
  if (e.target === art || e.pointerType === 'mouse') show(current + (e.clientX < innerWidth * 0.27 ? -1 : 1))
}
window.addEventListener('hashchange', () => show(hashIndex()))
motionPref.onchange = () => setPaused(motionPref.matches)
setPaused(paused)
show(hashIndex())
new ResizeObserver(fit).observe(main)
new ResizeObserver(size).observe($('#art'))
document.fonts.ready.then(fit)
requestAnimationFrame(frame)
