// Isolated browser geometry checks. Does not attach to a personal browser or
// capture screens. Supply PLAYWRIGHT_MODULE if Playwright is installed externally.
import assert from 'node:assert/strict'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const base=process.argv[2]||'http://127.0.0.1:5194'
const browser=await chromium.launch({headless:true})
let states=0
try {
  const page=await browser.newPage(),errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  for(const [width,height,safe]of [[1280,800,false],[390,844,false],[320,740,false],[390,844,true],[320,740,true],[844,390,true]]) {
    await page.setViewportSize({width,height})
    for(const year of [-2,-1,0,1,3,5,8,10]) {
      await page.goto(`${base}/tests/constellation/review.html?age=${year}${safe?'&safe=1':''}`)
      await page.locator('.cl-sky-svg').waitFor()
      const opening=await page.evaluate(()=>{
        const people=[...document.querySelectorAll('[data-person]')].filter(g=>Number(g.getAttribute('opacity'))>.001).map(g=>g.dataset.person)
        const paths=[...document.querySelectorAll('[data-living-trail]')].filter(g=>Number(g.getAttribute('opacity'))>.001&&g.querySelector('path')?.getAttribute('d')).map(g=>g.dataset.livingTrail)
        const x=id=>Number(document.querySelector(`[data-person="${id}"] circle`)?.getAttribute('cx'))
        return {people,paths,pairDistance:x('grandpa')-x('grandma'),brotherGap:x('brother')-x('grandpa')}
      })
      if(year<=1) {
        const family=['grandma','grandpa','mom','dad','brother','self']
        assert.ok(opening.people.every(id=>family.includes(id)),`age ${year}: acquaintance before birth`)
        assert.ok(opening.paths.every(id=>family.includes(id)),`age ${year}: acquaintance trail before birth`)
        for(const id of ['grandma','grandpa','mom','dad'])assert.ok(opening.people.includes(id))
      }
      if(year===3)assert.ok(opening.people.includes('kindergarten-friend'))
      assert.ok(opening.pairDistance>=26&&opening.pairDistance<=38,`age ${year}: grandparents separate`)
      assert.ok(opening.brotherGap>30,`age ${year}: Grandpa and Brother collide`)
      states++
    }
    for(const year of [85,90,95,100,130,180,200,215,230,500]) {
      await page.goto(`${base}/tests/constellation/review.html?age=${year}${safe?'&safe=1':''}`)
      await page.locator('.cl-sky-svg').waitFor()
      const state=await page.evaluate(()=>{
        const svg=document.querySelector('.cl-sky-svg'),height=svg.viewBox.baseVal.height
        const names=[...document.querySelectorAll('[data-label]')].filter(g=>Number(g.getAttribute('opacity'))>.85).map(g=>{
          const r=g.querySelector('text').getBoundingClientRect()
          return {id:g.dataset.label,x:r.x,y:r.y,right:r.right,bottom:r.bottom}
        })
        const overlaps=[]
        for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++) {
          const a=names[i],b=names[j]
          if(Math.min(a.right,b.right)-Math.max(a.x,b.x)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>2)overlaps.push([a.id,b.id])
        }
        const remembered=['self','partner','mom','dad','grandma','grandpa','brother'].map(id=>{
          const group=document.querySelector(`[data-person="${id}"]`),dot=group?.querySelector('circle')
          return dot&&Number(group.getAttribute('opacity'))>.8&&Number(dot.getAttribute('cx'))>104&&Number(dot.getAttribute('cx'))<788&&Number(dot.getAttribute('cy'))>15&&Number(dot.getAttribute('cy'))<height*.73
        })
        const root=document.querySelector('[data-ancestor="self"]')?.getAttribute('d'),you=document.querySelector('[data-person="self"] circle')
        return {overlaps,remembered,root,you:[you?.getAttribute('cx'),you?.getAttribute('cy')],youLabel:names.some(n=>n.id==='self'),axis:Number(document.querySelector('.cl-age-axis').getAttribute('opacity')),individuals:document.querySelectorAll('[data-future-life],[data-living-trail]').length,links:document.querySelectorAll('[data-memorial-link]').length,tooltips:document.querySelectorAll('svg title,[title]').length,overflow:document.documentElement.scrollWidth>innerWidth}
      })
      assert.deepEqual(state.overlaps,[],`${width}x${height} year ${year}`)
      assert.equal(state.tooltips,0);assert.equal(state.overflow,false)
      if(year>=115){assert.ok(state.remembered.every(Boolean));assert.equal(state.links,7);assert.ok(state.youLabel)}
      if(year<=200)assert.equal(state.axis,1)
      if(year===215)assert.ok(Math.abs(state.axis-.5)<1e-7)
      if(year>=230)assert.equal(state.axis,0)
      if(year>=200)assert.equal(state.individuals,0)
      if(year>120)assert.ok(state.root.startsWith(`M${state.you[0]},${state.you[1]} `),'the mass must visibly originate at You')
      states++
    }
  }
  // The age scale shares the narrow margin with the captions. Use the
  // browser's actual glyph bounds for three-digit years and saved names.
  for (const [width, height, seconds, large] of [
    [320, 680, 100, true], [320, 680, 102, true], [320, 680, 106, true], [320, 680, 111, true],
    [844, 390, 100, false], [568, 320, 102, false], [568, 320, 106, false], [568, 320, 111, false],
    [320, 680, 31, true], [320, 680, 102, false], [568, 320, 85, false],
    [844, 390, 8.5, false], [568, 320, 9, false], [390, 844, 76, false], [844, 390, 125, false],
    [320, 680, 41, false], [568, 320, 41, false], [390, 844, 44.6, true], [320, 680, 51, false],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(`${base}/tests/constellation/review.html?safe&progress=${Math.min(1, seconds / 120)}&future=${Math.max(0, seconds - 120)}${large ? '&large' : ''}`)
    await page.locator('.cl-sky-svg').waitFor()
    const conflicts = await page.evaluate(async () => {
      await document.fonts.ready
      const canvas = document.querySelector('.cl-canvas').getBoundingClientRect()
      const labels = [...document.querySelectorAll('[data-label] text, .cl-age-axis text, .cl-story-message')]
        .filter(element => {
          const group = element.closest('[data-label], .cl-age-axis')
          return !group || Number(group.getAttribute('opacity')) > .6
        })
      const problems = []
      for (const element of labels) {
        const id = element.parentElement.dataset.label
        if (!id) continue
        const a = element.getBoundingClientRect()
        for (const star of document.querySelectorAll('[data-person]')) {
          if (Number(star.getAttribute('opacity')) < .65) continue
          const b = star.querySelector('circle:last-of-type').getBoundingClientRect()
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
            problems.push(`${id} covers ${star.dataset.person}’s light`)
        }
      }
      for (const [i, element] of labels.entries()) {
        const a = element.getBoundingClientRect()
        if (a.left < canvas.left - .5 || a.right > canvas.right + .5 || a.top < canvas.top - .5 || a.bottom > canvas.bottom + .5)
          problems.push(`Clipped ${element.textContent}`)
        for (const other of labels.slice(i + 1)) {
          const b = other.getBoundingClientRect()
          if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2)
            problems.push([element.textContent, other.textContent])
        }
      }
      return problems
    })
    assert.deepEqual(conflicts, [], `${width}×${height} at ${seconds}s`)
    states++
  }
  for (const reduced of [false, true]) {
    await page.goto(`${base}/tests/constellation/review.html?safe${reduced ? '&reduced' : ''}`)
    await page.locator('.cl-sky-svg').waitFor()
    for (const [second, event] of [[9, 'cradle'], [38, 'cradle'], [41, null], [44, null], [46, null], [51, 'memory'], [78, 'cradle']]) {
      const { thread, brother, trail } = await page.evaluate(async t => {
        window.showSecond(t)
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        return {
          thread: document.querySelector('[data-thread]')?.dataset.thread ?? null,
          brother: document.querySelector('[data-person="brother"]')?.getAttribute('opacity'),
          trail: document.querySelector('[data-living-trail="brother"]')?.getAttribute('opacity'),
        }
      }, second)
      assert.equal(thread, reduced ? null : event, `thread at ${second}s`)
      if (second === 44) {
        assert.equal(brother, '0', 'the light goes out')
        assert.ok(Number(trail) > .9, 'the last part of his trail remains visible')
      }
      if (second === 41 || second === 46) assert.equal(brother, '1')
      states++
    }
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({states,pageErrors:errors,method:'isolated headless DOM geometry; no screenshots'}))
} finally {await browser.close()}
