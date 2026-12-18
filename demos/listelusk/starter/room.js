/* global HOUSE */
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Euler,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const canvas = document.querySelector('#room-canvas');
const play = document.querySelector('#play-room');
const reset = document.querySelector('#reset-room');
const status = document.querySelector('#room-status');

try {
  startRoom(HOUSE);
} catch (error) {
  console.error(error);
  status.textContent = 'The room could not start. Check your browser’s WebGL support and any edits to this file.';
}

function startRoom(house) {
  const { room, spawn, objects } = house;
  const { width, depth, height } = room;
  const scene = new Scene();
  scene.background = new Color(room.wallColor);
  const camera = new PerspectiveCamera(64, 1, 0.035, 40);
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const colliders = [];
  const materials = new Map();

  function material(color) {
    if (!materials.has(color)) materials.set(color, new MeshStandardMaterial({ color, roughness: 0.85 }));
    return materials.get(color);
  }

  function addMesh(geometry, surface, x, y, z, castShadow = true) {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  function box(x, y, z, w, h, d, color, { round = 0, solid = false, shadow = true } = {}) {
    const geometry = round
      ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2, h / 2, d / 2))
      : new BoxGeometry(w, h, d);
    const mesh = addMesh(geometry, material(color), x, y + h / 2, z, shadow);
    if (solid) {
      colliders.push({
        left: x - w / 2, right: x + w / 2,
        back: z - d / 2, front: z + d / 2,
        bottom: y, top: y + h,
      });
    }
    return mesh;
  }

  function makeWalls() {
    box(0, -0.12, 0, width, 0.12, depth, room.floorColor, { shadow: false });
    const plankRows = Math.ceil(depth / 0.24);
    const rowDepth = depth / plankRows;
    const base = new Color(room.floorColor);

    for (let row = 0; row < plankRows; row++) {
      const start = row % 3 * 0.42 - 1.26;
      for (let left = start, column = 0; left < width; left += 1.48, column++) {
        const plankStart = Math.max(0, left);
        const plankEnd = Math.min(width, left + 1.48);
        const plankWidth = plankEnd - plankStart;
        if (plankWidth < 0.01) continue;
        const color = base.clone().multiplyScalar(0.89 + (row * 7 + column * 3) % 11 * 0.019);
        box(
          (plankStart + plankEnd - width) / 2, -0.016, (row + 0.5) * rowDepth - depth / 2,
          plankWidth - 0.005, 0.017, rowDepth - 0.004, '#' + color.getHexString(),
          { shadow: false }
        );
      }
    }

    for (const side of [-1, 1]) {
      box(0, 0, side * (depth / 2 + 0.05), width + 0.2, height, 0.1, room.wallColor, { shadow: false });
      box(side * (width / 2 + 0.05), 0, 0, 0.1, height, depth, room.wallColor, { shadow: false });
      box(0, 0, side * (depth / 2 - 0.025), width, 0.10, 0.05, '#f9e7cb', { shadow: false });
      box(side * (width / 2 - 0.025), 0, 0, 0.05, 0.10, depth, '#f9e7cb', { shadow: false });
    }
    box(0, height, 0, width + 0.2, 0.1, depth + 0.2, '#f5e7d3', { shadow: false });
  }

  function landscape(w, h, x, y, z, outside) {
    const art = document.createElement('canvas');
    art.width = 384;
    art.height = 256;
    const context = art.getContext('2d');
    const sky = context.createLinearGradient(0, 10, 0, 180);
    sky.addColorStop(0, outside ? '#a7cbd3' : '#ebac90');
    sky.addColorStop(1, '#fae5ab');
    context.fillStyle = sky;
    context.fillRect(0, 0, 384, 256);
    context.fillStyle = '#fff2bd';
    context.beginPath();
    context.arc(91, 85, outside ? 24 : 36, 0, Math.PI * 2);
    context.fill();

    const hills = [
      ['#9aab8d', 113, 56, 184],
      ['#7d9980', 164, 234, 102],
      ['#557b66', 191, 124, 200],
    ];
    for (const [color, horizon, crest, edge] of hills) {
      context.fillStyle = color;
      context.beginPath();
      context.moveTo(0, horizon);
      context.bezierCurveTo(148, crest, 213, crest, 384, edge);
      context.lineTo(384, 256);
      context.lineTo(0, 256);
      context.closePath();
      context.fill();
    }

    if (outside) {
      for (let i = 0; i < 17; i++) {
        const treeX = 8 + i * 23;
        const treeY = 224 + Math.cos(i * 0.66) * 23;
        const treeHeight = 27 + i % 5 * 11;
        context.fillStyle = i % 2 ? '#3f6258' : '#466f60';
        context.beginPath();
        context.moveTo(treeX - 10, treeY);
        context.lineTo(treeX, treeY - treeHeight);
        context.lineTo(treeX + 10, treeY);
        context.closePath();
        context.fill();
      }
    }

    const texture = new CanvasTexture(art);
    texture.colorSpace = SRGBColorSpace;
    const surface = new MeshBasicMaterial({ map: texture, toneMapped: false });
    addMesh(new PlaneGeometry(w, h), surface, x, y + h / 2, z, false);
  }

  function windowOrPicture(x, y, z, w, h, d, color, outside) {
    const edge = Math.min(w, h) * (outside ? 0.042 : 0.085);
    box(x, y, z, w, h, d, color, { shadow: false });
    landscape(w - edge * 2, h - edge * 2, x, y + edge, z + d / 2 + 0.002, outside);
    if (outside) {
      const front = z + d / 2 + edge / 2;
      box(x, y, front, edge, h, edge, color);
      box(x, y + h * 0.52, front, w, edge, edge, color);
      box(x, y - edge * 0.35, front + edge * 0.5, w + edge, edge, edge * 2, color, { round: 0.015 });
    }
  }

  function furniture({ type, position: [x, y, z], size: [w, h, d], color }) {
    switch (type) {
      case 'sofa': {
        box(x, y, z, w, h * 0.38, d, color, { round: 0.09, solid: true });
        box(x, y + h * 0.34, z + d * 0.10, w * 0.82, h * 0.17, d * 0.77, color, { round: 0.055, solid: true });
        box(x, y + h * 0.31, z - d * 0.36, w, h * 0.69, d * 0.28, color, { round: 0.09, solid: true });
        for (const side of [-1, 1]) {
          box(x + side * w * 0.445, y + h * 0.31, z, w * 0.11, h * 0.45, d, color, { round: 0.06, solid: true });
          const pillow = box(x + side * w * 0.26, y + h * 0.48, z - d * 0.17, w * 0.22, h * 0.36, d * 0.22,
            side < 0 ? '#e8b478' : '#d8866e', { round: 0.09 });
          pillow.rotation.set(-0.24, 0, side * 0.2);
        }
        break;
      }
      case 'table': {
        box(x, y + h * 0.78, z, w, h * 0.22, d, color, { round: 0.035, solid: true });
        for (const dx of [-0.38, 0.38]) {
          for (const dz of [-0.35, 0.35]) {
            box(x + w * dx, y, z + d * dz, w * 0.08, h * 0.79, d * 0.10, color, { round: 0.02, solid: true });
          }
        }
        box(x - w * 0.16, y + h, z, w * 0.30, h * 0.08, d * 0.42, '#e7d3ab', { round: 0.008 });
        box(x - w * 0.18, y + h * 1.08, z, w * 0.32, h * 0.07, d * 0.44, '#436f6d', { round: 0.008 }).rotation.y = 0.14;
        break;
      }
      case 'plant': {
        const radius = Math.min(w, d) / 2;
        addMesh(new CylinderGeometry(radius, radius * 0.76, h * 0.39, 16),
          material('#b86a51'), x, y + h * 0.195, z);
        addMesh(new CylinderGeometry(radius * 0.91, radius * 0.91, h * 0.008, 16),
          material('#654c36'), x, y + h * 0.390, z);
        for (let i = 0; i < 7; i++) {
          const angle = i * Math.PI * 2 / 7;
          const leaf = addMesh(new SphereGeometry(1, 12, 8), material(color),
            x + Math.cos(angle) * w * 0.21, y + h * (0.62 + i % 3 * 0.045), z + Math.sin(angle) * d * 0.21);
          leaf.scale.set(w * 0.13, h * 0.27, d * 0.08);
          leaf.rotation.set(0, -angle, -0.39);
        }
        break;
      }
      case 'window':
      case 'picture':
        windowOrPicture(x, y, z, w, h, d, color, type === 'window');
        break;
      case 'rug':
        box(x, y, z, w, h, d, color, { round: 0.007, shadow: false });
        for (const side of [-1, 1]) {
          const stripe = '#f0c298';
          box(x + side * w * 0.455, y + h, z, w * 0.014, 0.002, d * 0.94, stripe, { shadow: false });
          box(x, y + h, z + side * d * 0.465, w * 0.92, 0.002, d * 0.014, stripe, { shadow: false });
        }
        break;
      case 'step':
        box(x, y, z, w, h, d, color, { round: 0.026, solid: true });
        box(x, y + h - 0.05, z + d / 2, w * 0.85, 0.016, 0.004, '#ffcf8a', { shadow: false });
        break;
      default:
        box(x, y, z, w, h, d, color, { round: 0.025, solid: true });
    }
  }

  makeWalls();
  objects.forEach(furniture);
  const daylight = new DirectionalLight('#ffd59b', 2.1);
  daylight.position.set(0.5, height - 0.15, -depth / 2 + 0.24);
  daylight.target.position.set(-width / 4, 0, depth / 4);
  daylight.castShadow = true;
  const shadowExtent = Math.max(width, depth, height) * 0.85;
  Object.assign(daylight.shadow.camera, {
    left: -shadowExtent, right: shadowExtent, top: shadowExtent, bottom: -shadowExtent, near: 0.05, far: shadowExtent * 4,
  });
  daylight.shadow.camera.updateProjectionMatrix();
  daylight.shadow.mapSize.set(1024, 1024);
  daylight.shadow.normalBias = 0.018;
  daylight.shadow.bias = -0.0003;
  scene.add(daylight, daylight.target, new HemisphereLight('#fff4dd', '#bd8f6d', 1.75));

  const player = new Vector3();
  const eyes = new Euler(0, 0, 0, 'YXZ');
  const eyeHeight = 0.49;
  const headHeight = 0.56;
  const radius = 0.10;
  const keys = new Set();
  const controlledKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
  let velocity = 0;
  let grounded = true;
  let jump = false;
  let needsRender = true;

  function resetPlayer() {
    player.set(spawn.x, 0, spawn.z);
    velocity = 0;
    grounded = true;
    jump = false;
    keys.clear();
    camera.position.set(player.x, eyeHeight, player.z);
    camera.lookAt(...spawn.lookAt);
    eyes.setFromQuaternion(camera.quaternion, 'YXZ');
    needsRender = true;
  }

  function overlaps(collider, x, z) {
    return x + radius > collider.left && x - radius < collider.right
      && z + radius > collider.back && z - radius < collider.front;
  }

  function canWalkTo(x, z) {
    if (Math.abs(x) > width / 2 - radius || Math.abs(z) > depth / 2 - radius) return false;
    return !colliders.some(collider => player.y < collider.top - 0.002
      && player.y + headHeight > collider.bottom && overlaps(collider, x, z));
  }

  function clampPitch() {
    eyes.x = Math.max(-1.42, Math.min(1.42, eyes.x));
  }

  function update(dt) {
    eyes.y += (Number(keys.has('ArrowLeft')) - Number(keys.has('ArrowRight'))) * 1.55 * dt;
    eyes.x += (Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'))) * 1.2 * dt;
    clampPitch();

    const forward = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
    const right = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    const distance = 1.65 * dt / (Math.hypot(forward, right) || 1);
    const nextX = player.x + (right * Math.cos(eyes.y) - forward * Math.sin(eyes.y)) * distance;
    const nextZ = player.z + (-forward * Math.cos(eyes.y) - right * Math.sin(eyes.y)) * distance;
    if (canWalkTo(nextX, player.z)) player.x = nextX;
    if (canWalkTo(player.x, nextZ)) player.z = nextZ;

    if (jump && grounded) velocity = 3.17;
    jump = false;
    grounded = false;
    velocity -= 9.2 * dt;
    let nextY = player.y + velocity * dt;
    if (velocity > 0) {
      let ceiling = height;
      for (const collider of colliders) {
        if (collider.bottom >= player.y + headHeight && overlaps(collider, player.x, player.z)) {
          ceiling = Math.min(ceiling, collider.bottom);
        }
      }
      if (nextY + headHeight >= ceiling) {
        nextY = ceiling - headHeight;
        velocity = 0;
      }
    } else {
      let floor = 0;
      for (const collider of colliders) {
        if (collider.top <= player.y + 0.002 && overlaps(collider, player.x, player.z)) {
          floor = Math.max(floor, collider.top);
        }
      }
      if (nextY <= floor) {
        nextY = floor;
        velocity = 0;
        grounded = true;
      }
    }
    player.y = nextY;
    camera.position.set(player.x, player.y + eyeHeight, player.z);
    camera.rotation.copy(eyes);
  }

  function keyboardMode() {
    canvas.focus({ preventScroll: true });
    status.textContent = 'Use the arrow keys to look around.';
  }

  play.addEventListener('click', async () => {
    keyboardMode();
    try {
      await canvas.requestPointerLock?.();
    } catch {
      keyboardMode();
    }
  });
  reset.addEventListener('click', () => {
    resetPlayer();
    canvas.focus({ preventScroll: true });
    status.textContent = 'Back at the starting point.';
  });
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === canvas;
    canvas.parentElement.toggleAttribute('data-locked', locked);
    status.textContent = locked ? 'Mouse look active. Press Esc to release.' : 'Use the arrow keys to look around.';
    keys.clear();
  });
  document.addEventListener('pointerlockerror', keyboardMode);
  document.addEventListener('mousemove', event => {
    if (document.pointerLockElement !== canvas) return;
    eyes.y -= event.movementX * 0.0024;
    eyes.x -= event.movementY * 0.0024;
    clampPitch();
    needsRender = true;
  });
  canvas.addEventListener('keydown', event => {
    if (!controlledKeys.has(event.code)) return;
    event.preventDefault();
    if (event.code === 'Space' && !event.repeat) jump = true;
    keys.add(event.code);
  });
  document.addEventListener('keyup', event => keys.delete(event.code));
  canvas.addEventListener('blur', () => keys.clear());
  window.addEventListener('blur', () => keys.clear());

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    needsRender = true;
  }

  let lastTime = null;
  function frame(time) {
    if (lastTime !== null && (needsRender || keys.size || jump || !grounded)) {
      update(Math.min((time - lastTime) / 1000, 0.025));
      renderer.render(scene, camera);
      needsRender = false;
    }
    lastTime = time;
  }

  resetPlayer();
  resize();
  renderer.render(scene, camera);
  new ResizeObserver(resize).observe(canvas);
  renderer.setAnimationLoop(frame);
  play.disabled = false;
  reset.disabled = false;
  status.textContent = 'Choose Play to focus the room.';
}
