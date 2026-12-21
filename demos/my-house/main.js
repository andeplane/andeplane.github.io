import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { start, move, defaults, views, nearFridge, nearLaundry, nearVitrine, safePosition } from './navigation.js'
import * as usage from './src/usage.ts'
import asset from './house.glb?url'

const byId = id => document.getElementById(id)
const canvas = byId('world'), enter = byId('enter'), story = byId('behind'), menu = byId('menu')
const reset = byId('reset'), stick = byId('stick'), tip = byId('tip')
const title = enter.querySelector('span'), notice = byId('notice')
const camera = new THREE.PerspectiveCamera(68, 1, .025, 32)
const scene = new THREE.Scene()
const keys = new Set()
let player = { ...start }, yaw = start.yaw, pitch = -.12
let freeMouse = false, walking = false, ready = false, dirty = true, touch = false, reachedUpper = false
let composer, renderer, look, thumb, previous = 0, frame = 0
const axis = new THREE.Vector2()
const layers = { ...defaults, details: true }
const objects = []
const fridgeHinge = new THREE.Group()
const cabinetLight = new THREE.PointLight(0xffbd75, 0.68, 1.3)
const interactions = [
  { button: byId('fridge'), action:'fridgeDoor', near:nearFridge, key:'fridgeOpen', labels:['Open fridge','Close fridge'] },
  { button: byId('laundry'), action:'laundry', near:nearLaundry, key:'laundryOpen', labels:['Show laundry','Hide laundry'] },
  { button: byId('vitrine'), action:'vitrineLights', near:nearVitrine, key:'vitrineOn', labels:['Light cabinet','Lights off'] },
]

function positionAt(view) {
  player = { ...view }
  yaw = view.yaw
  pitch = view.pitch ?? -.12
  dirty = true
  requestFrame()
}

function updateLayers(swinging = false) {
  for (const object of objects) {
    const { layer, action } = object.userData
    object.visible = (layer !== 'permanent' || layers.permanent)
      && (!object.userData.detail || layers.details)
      && (layer !== 'christmas' || layers.christmas)
      && (!object.userData.needsFurniture || layers.permanent)
      && (action !== 'laundry' || !layers.laundryOpen)
      && (action !== 'vitrineLights' || layers.vitrineOn)
  }
  byId('details').disabled = !layers.permanent
  byId('details').checked = layers.permanent && layers.details
  cabinetLight.visible = layers.permanent && layers.vitrineOn
  for (const { button, labels, key } of interactions) {
    button.querySelector('span').textContent = labels[Number(layers[key])]
  }
  const clear = safePosition(player, layers, swinging)
  if (clear !== player) positionAt(clear)
  dirty = true
  requestFrame()
}

function interact() {
  const active = interactions.find(({ button }) => !button.hidden)
  if (!walking || !active) return
  layers[active.key] = !layers[active.key]
  if (active.key === 'laundryOpen' && layers.laundryOpen) {
    positionAt(views.find(view => view.name === 'Laundry'))
  }
  updateLayers(active.key === 'fridgeOpen')
  canvas.focus({ preventScroll:true })
}

function prepareObjects(model) {
  // Blender exports world-baked coordinates. Attach the door only after traversal
  // so changing the parent cannot skip a sibling in the glTF scene.
  model.traverse(object => {
    if (object.userData.layer || object.userData.action) objects.push(object)
  })
  fridgeHinge.position.set(3.852, 0, -8.291)
  cabinetLight.position.set(4.08, 2.01, -4.539)
  scene.add(fridgeHinge, cabinetLight)
  for (const object of objects) {
    if (object.userData.action === 'fridgeDoor') fridgeHinge.attach(object)
  }
  for (const item of interactions) {
    item.available = objects.some(object => object.userData.action === item.action)
  }
  updateLayers()
}

function render(time) {
  frame = 0
  const dt = Math.max(0, Math.min((time - previous) / 1000, .055))
  previous = time
  const target = layers.fridgeOpen ? -Math.PI / 2 : 0
  if (fridgeHinge.rotation.y !== target) {
    const step = matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.PI : dt * 4.6
    const delta = target - fridgeHinge.rotation.y
    fridgeHinge.rotation.y = Math.abs(delta) <= step ? target : fridgeHinge.rotation.y + Math.sign(delta) * step
    dirty = true
  }
  if (walking) {
    const key = code => +keys.has(code)
    const forward = key('KeyW') - key('KeyS') - axis.y
    const right = key('KeyD') - key('KeyA') + axis.x
    const turn = key('ArrowLeft') - key('ArrowRight')
    const tilt = key('ArrowUp') - key('ArrowDown')
    if (turn || tilt) rotate(-turn * dt * 1.55, -tilt * dt * 1.3)
    if (forward || right) {
      const speed = dt * 1.24 / Math.max(1, Math.hypot(right,forward))
      const sin = Math.sin(yaw), cos = Math.cos(yaw)
      player = move(player, (right*cos - forward*sin)*speed, (-forward*cos - right*sin)*speed, layers)
      document.body.classList.add('moved')
      dirty = true
      if (player.y > 4.1 && !reachedUpper) {
        reachedUpper = true
        usage.upstairs()
      }
    }
  }
  if (keys.size || axis.lengthSq() || fridgeHinge.rotation.y !== target) frame = requestAnimationFrame(render)
  if (!dirty || !ready) return
  // Step back and lower the camera slightly to fit both laundry shelves and
  // the machines in the shallow space between the sink and the sliding doors.
  const inspecting = layers.laundryOpen && layers.permanent && nearLaundry(player)
  const fov = inspecting ? (camera.aspect < 1 ? 105 : 90) : (camera.aspect < 1 ? 82 : 68)
  if (camera.fov !== fov) {
    camera.fov = fov
    camera.updateProjectionMatrix()
  }
  camera.position.set(player.x,player.y - (inspecting ? .24 : 0),player.z)
  camera.rotation.set(pitch,yaw,0,'YXZ')
  composer.render()
  drawPlan()
  for (const { button, available, near } of interactions) {
    button.hidden = !available || !layers.permanent || !near(player)
  }
  dirty = false
}

function requestFrame() {
  if (!frame) {
    previous = performance.now()
    frame = requestAnimationFrame(render)
  }
}

function rotate(dx,dy) {
  yaw -= dx
  pitch = THREE.MathUtils.clamp(pitch-dy,-1.5,1.5)
  dirty = true
}

function drawPlan() {
  const upper = player.y > 2.83
  const garden = !upper && player.z > 0
  const base = upper ? 1408 : 1077
  byId('plan').querySelector('svg').setAttribute('viewBox', upper ? '-50 -42 550 1600' : garden ? '-50 1000 550 1160' : '-50 -42 550 1170')
  byId('outline').setAttribute('d', upper ?
    'M0 0H217V309H448V1408H0ZM0 1408v102h448v-102' :
    'M163 1077H0V0H448V1077H234M56 1077V2097H446V1077')
  byId('walls').setAttribute('d', upper ?
    'M0 172h74m76 0h67M0 323h65m142 0h10M222 310v252m0 69v248m0 67v34m0 66v362M222 787h226M222 963h226M0 963h121M0 1183h132m70 0h15M92 594v264H0' :
    'M0 263h92v250H0M215 0V82m0 79v80H448M218 241V513h76m84 0h70M174 513h44')
  byId('stairs').setAttribute('transform', upper ? 'translate(0,10)' : 'translate(0,-321)')
  byId('arrow').setAttribute('transform', 'translate(' + player.x*100 + ',' + (base+player.z*100) + ') rotate(' + (-yaw*180/Math.PI) + ')')
  byId('level').textContent = player.y > 1.56 && player.y < 4.1 ? 'Staircase' : upper ? 'Upper floor' : garden ? 'Garden' : 'Ground floor'
}

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(2400000/(w*h)))
  camera.aspect = w/h
  camera.updateProjectionMatrix()
  renderer.setSize(Math.round(w*ratio), Math.round(h*ratio), false)
  composer.setSize(canvas.width,canvas.height)
  dirty = true
  requestFrame()
}

async function load() {
  renderer = new THREE.WebGLRenderer({ canvas, powerPreference:'high-performance' })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.03
  scene.background = new THREE.Color(0xdbe7f0)
  scene.add(new THREE.HemisphereLight(0xfff9ee,0xe1d3c3,1.22))
  const sun = new THREE.DirectionalLight(0xfff1d5,1.42)
  sun.position.set(3.7,4,5)
  scene.add(sun)
  function light(x,y,z,color,power,radius) {
    const lamp = new THREE.PointLight(color,power,radius)
    lamp.position.set(x,y,z)
    scene.add(lamp)
  }
  for (const level of [0,2.56]) {
    light(1.8,level+1.95,.08,0xd2edff,5.1,6)
    light(2.8,level+2.18,-4.4,0xffd49a,2.6,4.3)
    light(1.35,level+2.14,-8.5,0xffe5c4,2.4,4.7)
  }
  light(3.35,2.15,-9.70,0xfff1dc,2.2,2.9)
  light(1.29,4.60,-11.41,0xffede0,2.2,3.4)
  const {scene: model} = await new GLTFLoader().loadAsync(asset, e => {
    if (e.lengthComputable && e.total) title.textContent = 'Loading ' + Math.min(99,Math.round(e.loaded/e.total*100)) + '%'
  })
  scene.add(model)
  prepareObjects(model)
  composer = new EffectComposer(renderer)
  composer.addPass(new RenderPass(scene,camera))
  const ao = new GTAOPass(scene,camera,1,1)
  ao.updateGtaoMaterial({ radius:.42, distanceExponent:1.6, thickness:.35, samples:12 })
  ao.updatePdMaterial({ radius:5, rings:2, samples:8 })
  ao.blendIntensity = 1.2
  composer.addPass(ao)
  const smaa = new SMAAPass()
  composer.addPass(smaa)
  composer.addPass(new OutputPass())
  resize()
  ready = true
  render(performance.now())
  title.textContent = 'Step inside'
  enter.disabled = false
  byId('explore').disabled = false
  window.addEventListener('resize',resize)
}

function clearMotion() {
  keys.clear()
  look = thumb = null
  axis.set(0,0)
  stick.firstElementChild.style.transform = ''
}
function pause() {
  if (!walking) return
  walking = false
  freeMouse = false
  if (document.pointerLockElement === canvas) document.exitPointerLock()
  clearMotion()
  document.body.classList.remove('walking','moved')
  title.textContent = 'Continue'
  reset.hidden = false
  enter.focus({ preventScroll:true })
}
function begin(event) {
  if (!ready || walking || story.open || menu.open) return
  touch = event.pointerType === 'touch' || (event.pointerType !== 'mouse' && matchMedia('(pointer:coarse)').matches)
  clearMotion()
  walking = true
  document.body.classList.toggle('touch',touch)
  document.body.classList.add('walking')
  tip.textContent = touch ? 'Drag to look · Thumbstick to walk' : 'WASD to walk · Mouse to look · Esc to pause'
  canvas.focus({preventScroll:true})
  if (!touch) {
    try { canvas.requestPointerLock()?.catch(unlocked) } catch { unlocked() }
  }
  usage.entered(touch)
  requestFrame()
}
// Embedded browsers and some headless hosts deny pointer lock. Keep
// first-person look available within the window without holding a button.
function unlocked() {
  if (walking && !touch) {
    freeMouse = true
    tip.textContent = 'WASD to walk · Move mouse to look · Arrows to turn · Esc to pause'
  }
}
document.addEventListener('pointerlockerror',unlocked)
document.addEventListener('pointerlockchange',() => {
  if (!document.pointerLockElement && !touch && !freeMouse) pause()
})
window.addEventListener('blur',pause)
canvas.addEventListener('keydown',e => { if (e.code === 'Enter' && !walking) begin(e) })
document.addEventListener('visibilitychange',() => { if (document.hidden) pause() })
enter.addEventListener('click',begin)
canvas.addEventListener('click',begin)
byId('pause').addEventListener('click',pause)
function openMenu() {
  if (!ready || menu.open || story.open) return
  pause()
  byId('resume').firstChild.textContent = reset.hidden ? 'Step inside ' : 'Continue '
  menu.showModal()
  menu.scrollTop = 0
}
byId('explore').addEventListener('click', openMenu)
byId('quick-menu').addEventListener('click', openMenu)
byId('resume').addEventListener('click', event => {
  menu.close()
  begin(event)
})
for (const layer of ['permanent', 'details', 'christmas']) {
  const input = byId(layer)
  input.checked = layers[layer]
  input.addEventListener('change', () => {
    layers[layer] = input.checked
    updateLayers()
  })
}
for (const { button } of interactions) button.addEventListener('click', interact)
for (const view of views) {
  const button = document.createElement('button')
  button.textContent = view.name
  button.addEventListener('click', event => {
    menu.close()
    positionAt(view)
    begin(event)
  })
  byId(view.y > start.y ? 'upper-rooms' : 'ground-rooms').append(button)
}
reset.addEventListener('click',() => {
  menu.close()
  positionAt(start)
  reset.hidden = true
  title.textContent = 'Step inside'
  enter.focus({ preventScroll:true })
})
menu.addEventListener('click', e => {
  if (e.target === menu) menu.close()
})
byId('story').addEventListener('click',() => {
  story.showModal()
  story.scrollTop = 0
  usage.storyOpened()
})
story.addEventListener('click', e => {
  if (e.target === story) story.close()
})
window.addEventListener('keydown', e => {
  if (!walking || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.code === 'KeyM' && !e.repeat) { openMenu(); return }
  if (e.code === 'KeyF' && !e.repeat) { interact(); return }
  if (e.code === 'Escape') { pause(); return }
  if (/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
    e.preventDefault()
    keys.add(e.code)
    requestFrame()
  }
})
window.addEventListener('keyup', e => keys.delete(e.code))
document.addEventListener('mousemove', e => {
  if (walking && (document.pointerLockElement === canvas || freeMouse)) {
    rotate(e.movementX*.0019,e.movementY*.0019)
    requestFrame()
  }
})
canvas.addEventListener('pointerdown',e => {
  if (!walking || document.pointerLockElement || freeMouse || look) return
  look = { id:e.pointerId,x:e.clientX,y:e.clientY }
  canvas.setPointerCapture(e.pointerId)
})
canvas.addEventListener('pointermove',e => {
  if (look?.id !== e.pointerId) return
  rotate((e.clientX-look.x)*.004,(e.clientY-look.y)*.004)
  look.x=e.clientX
  look.y=e.clientY
  requestFrame()
})
canvas.addEventListener('lostpointercapture',e => { if (look?.id === e.pointerId) look = null })
function steer(e) {
  if (thumb !== e.pointerId) return
  const box = stick.getBoundingClientRect()
  axis.set(e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2).divideScalar(35).clampLength(0,1)
  stick.firstElementChild.style.transform = 'translate('+axis.x*35+'px,'+axis.y*35+'px)'
  requestFrame()
}
stick.addEventListener('pointerdown',e => {
  if (thumb !== null) return
  thumb = e.pointerId
  stick.setPointerCapture(e.pointerId)
  steer(e)
})
stick.addEventListener('pointermove',steer)
stick.addEventListener('lostpointercapture',e => {
  if (thumb === e.pointerId) {
    thumb = null
    axis.set(0,0)
    stick.firstElementChild.style.transform=''
  }
})
function fail() {
  ready = false
  pause()
  if (menu.open) menu.close()
  byId('explore').hidden = true
  byId('plan').hidden = true
  title.textContent = 'Reload'
  enter.disabled = false
  reset.hidden = true
  notice.textContent = 'The 3D view needs WebGL 2. Check your connection or try another browser.'
  enter.onclick = () => location.reload()
}
canvas.addEventListener('webglcontextlost',fail)
load().catch(error => {console.error(error);fail()})
