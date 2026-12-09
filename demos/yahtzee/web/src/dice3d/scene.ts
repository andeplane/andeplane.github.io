// The 3D dice tray: six ivory dice on a transparent canvas laid over the CSS
// felt. Renders only while something moves or after a resize; at rest no frame
// is drawn. One instance is shared for the whole visit, so remounting the tray
// (a new game after the last one) does not create a new WebGL context.
import {
  AdditiveBlending,
  AmbientLight,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { faceUpValue } from "./orientation.ts";
import { slidePath, type Path } from "./motion.ts";
import { DIE_RADIUS, DIE_SIZE, HOLD_OFFSET, planRoll, restPose, SLOT_SPACING, type DiePose } from "./layout.ts";
import { contactShadowTexture, faceTextures, glowTexture, softShadowTexture } from "./textures.ts";

const ELEVATION = (71 * Math.PI) / 180; // camera angle above the felt
const DISTANCE = 15;
const HOLD_SECONDS = 0.2;
const EXIT_SECONDS = 0.34;

export interface SceneEvents {
  /** A roll started or ended (the tray shows a tap-to-skip layer while true). */
  onRolling?: (rolling: boolean) => void;
  /** The dice of a roll have all come to rest (or the roll was skipped). */
  onRollSettled?: () => void;
  /** The first die of a roll hit the felt. */
  onLand?: () => void;
  /** WebGL was lost; the tray should fall back to flat dice. */
  onLost?: () => void;
}

interface Animation {
  kind: "roll" | "slide" | "exit";
  start: number;
  paths: (Path | null)[];
  end: number;
  landed: boolean;
  firstImpact: number;
}

export class DiceScene {
  readonly canvas: HTMLCanvasElement;
  events: SceneEvents = {};
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(20, 2.7, 0.5, 60);
  private readonly dice: Group[] = [];
  private readonly contacts: Mesh[] = [];
  private readonly softShadows: Mesh[] = [];
  private readonly glows: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private readonly disposables: { dispose(): void }[] = [];
  /** Resting pose of each die without the hold offset; null when not on the tray. */
  /** Dice on the tray: 6 (Maxi) or 5 (Yahtzee). */
  private count = 6;
  private slots: (DiePose | null)[] = Array(6).fill(null);
  private held: boolean[] = Array(6).fill(false);
  private glowLevel = Array(6).fill(0);
  private anim: Animation | null = null;
  private frame = 0;
  private width = 0;
  private height = 0;
  private bleed = 0;
  private lost = false;
  private frozenAt: number | null = null;
  private readonly pose = { p: new Vector3(), q: new Quaternion() };

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "dice-canvas";
    this.canvas.setAttribute("aria-hidden", "true");
    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      powerPreference: "default",
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    const pmrem = new PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.55;
    this.disposables.push(env);

    // Warm key light from the upper left, a cool green bounce from the felt.
    const key = new DirectionalLight(0xfff1dc, 2.1);
    key.position.set(-3.2, 8, 4.5);
    const fill = new HemisphereLight(0xfff8ee, 0x1f5a43, 0.7);
    const ambient = new AmbientLight(0xffffff, 0.12);
    this.scene.add(key, fill, ambient);

    const geometry = new RoundedBoxGeometry(DIE_SIZE, DIE_SIZE, DIE_SIZE, 5, DIE_RADIUS);
    const { maps, bumps } = faceTextures(DIE_RADIUS);
    const materials = maps.map(
      (map, i) =>
        new MeshPhysicalMaterial({
          map,
          bumpMap: bumps[i],
          bumpScale: 2.2,
          color: 0xffffff,
          roughness: 0.34,
          metalness: 0,
          clearcoat: 0.55,
          clearcoatRoughness: 0.18,
        }),
    );
    const contactTex = contactShadowTexture();
    const softTex = softShadowTexture();
    const glowTex = glowTexture();
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.disposables.push(geometry, plane, contactTex, softTex, glowTex, ...materials, ...maps, ...bumps);

    for (let i = 0; i < 6; i++) {
      const die = new Group();
      const mesh = new Mesh(geometry, materials);
      die.add(mesh);
      die.visible = false;
      this.dice.push(die);

      const contactMat = new MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.55 });
      this.disposables.push(contactMat);
      const contact = new Mesh(plane, contactMat);
      contact.renderOrder = 1;
      contact.visible = false;
      this.contacts.push(contact);

      const softMat = new MeshBasicMaterial({ map: softTex, transparent: true, depthWrite: false, opacity: 0.4 });
      this.disposables.push(softMat);
      const soft = new Mesh(plane, softMat);
      soft.renderOrder = 0;
      soft.visible = false;
      this.softShadows.push(soft);

      const glowMat = new MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
        blending: AdditiveBlending,
      });
      this.disposables.push(glowMat);
      const glow = new Mesh(plane, glowMat);
      glow.renderOrder = 0;
      glow.visible = false;
      this.glows.push(glow);

      this.scene.add(soft, glow, contact, die);
    }

    this.canvas.addEventListener("webglcontextlost", this.handleLost);
    this.canvas.addEventListener("webglcontextrestored", this.handleRestored);
    // Reviews and tests reach the scene through its canvas.
    Object.defineProperty(this.canvas, "diceScene", { value: this });
  }

  /** For reviews: hold animations at `seconds` after their start; null runs them in real time again. */
  freezeAt(seconds: number | null) {
    if (seconds === null && this.frozenAt !== null && this.anim) this.anim.start = performance.now() - this.frozenAt * 1000;
    this.frozenAt = seconds;
    this.invalidate();
  }

  /** Size in CSS pixels; `bleed` is extra canvas above the tray where tossed dice may fly. */
  setSize(width: number, height: number, bleed: number) {
    if (width === this.width && height === this.height && bleed === this.bleed) return;
    this.width = width;
    this.height = height;
    this.bleed = bleed;
    if (width < 2 || height < 2) return;
    this.renderer.setSize(width, height, false);
    const aspect = width / height;
    // The columns (five or six) span exactly the canvas width at the tray's centre.
    const visibleWidth = this.count * SLOT_SPACING;
    const halfHeight = visibleWidth / aspect / 2;
    this.camera.fov = (2 * Math.atan(halfHeight / DISTANCE) * 180) / Math.PI;
    this.camera.aspect = aspect;
    const target = new Vector3(0, 0.42, 0.2);
    this.camera.position.set(0, target.y + DISTANCE * Math.sin(ELEVATION), target.z + DISTANCE * Math.cos(ELEVATION));
    this.camera.lookAt(target);
    // Centre the tray part of the canvas, not the whole canvas.
    this.camera.setViewOffset(width, height, 0, -bleed / 2, width, height);
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  /** Sets the number of dice (5 or 6): clears the tray and refits the camera. */
  setCount(count: number) {
    if (count === this.count) return;
    this.finish();
    this.count = count;
    for (const die of this.dice) die.visible = false;
    this.clear();
    const { width, height, bleed } = this;
    this.width = 0;
    this.setSize(width, height, bleed);
  }

  /** Show dice without a roll: snap changed values, slide dice whose hold changed. */
  show(values: readonly number[] | null, held: readonly boolean[], animate: boolean) {
    if (this.matches(values, held)) return; // nothing to change: let a running roll finish
    this.finish();
    if (values === null) {
      if (animate && this.slots.some(Boolean)) this.exit();
      else this.clear();
      return;
    }
    const paths: (Path | null)[] = [];
    let moving = false;
    for (let i = 0; i < this.count; i++) {
      const slot = this.slots[i];
      const want = held[i];
      if (!slot || faceUpValue(slot.q) !== values[i]) {
        this.slots[i] = restPose(i, false, values[i], (Math.random() * 1e9) | 0, this.count);
        this.held[i] = want;
        this.glowLevel[i] = want ? 1 : 0;
        paths.push(null);
        continue;
      }
      if (this.held[i] !== want && animate) {
        paths.push(slidePath(this.display(i, this.held[i]), this.display(i, want), HOLD_SECONDS));
        moving = true;
      } else paths.push(null);
      this.held[i] = want;
      if (!animate) this.glowLevel[i] = want ? 1 : 0;
    }
    if (moving) this.startAnimation("slide", paths, HOLD_SECONDS);
    else this.place();
  }

  /** Roll: the `rolled` dice tumble to `values`; the others stay where they are. */
  roll(values: readonly number[], held: readonly boolean[], rolled: readonly boolean[], seed: number) {
    this.finish();
    const previous = this.slots.map((slot, i) => (slot ? this.display(i, this.held[i]) : null));
    const plan = planRoll(previous, values, held, rolled, seed);
    for (let i = 0; i < this.count; i++) {
      const keep = !rolled[i] && previous[i] !== null;
      if (!keep) {
        this.slots[i] = { p: plan.rest[i].p.clone(), q: plan.rest[i].q.clone() };
        this.slots[i]!.p.z -= held[i] && !rolled[i] ? HOLD_OFFSET : 0;
        this.held[i] = held[i] && !rolled[i];
      }
    }
    this.startAnimation("roll", plan.paths, plan.end);
  }

  /** Jump to the end of whatever is moving. */
  skip() {
    this.finish();
  }

  get animating() {
    return this.anim !== null;
  }

  /** False while the WebGL context is lost. */
  get usable() {
    return !this.lost;
  }

  /** The value each die shows, read back from the orientation of its mesh (null when not shown). */
  faceUp(): (number | null)[] {
    return this.dice.map((die) => (die.visible ? faceUpValue(die.quaternion) : null));
  }

  attach(host: HTMLElement) {
    if (this.canvas.parentElement !== host) host.prepend(this.canvas);
    this.invalidate();
  }

  detach(host: HTMLElement) {
    if (this.canvas.parentElement === host) host.removeChild(this.canvas);
    this.finish();
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.canvas.removeEventListener("webglcontextlost", this.handleLost);
    this.canvas.removeEventListener("webglcontextrestored", this.handleRestored);
    for (const d of this.disposables) d.dispose();
    this.renderer.dispose();
  }

  // ------------------------------------------------------------------ internals

  private matches(values: readonly number[] | null, held: readonly boolean[]): boolean {
    const slots = this.slots.slice(0, this.count);
    if (values === null) return slots.every((s) => s === null);
    return slots.every((s, i) => s !== null && faceUpValue(s.q) === values[i] && this.held[i] === held[i]);
  }

  private display(i: number, held: boolean): DiePose {
    const slot = this.slots[i]!;
    const p = slot.p.clone();
    if (held) p.z += HOLD_OFFSET;
    return { p, q: slot.q.clone() };
  }

  private exit() {
    const paths: (Path | null)[] = [];
    for (let i = 0; i < this.count; i++) {
      if (!this.slots[i]) {
        paths.push(null);
        continue;
      }
      const from = this.display(i, this.held[i]);
      const to = { p: new Vector3(from.p.x * 0.7, 0.5, 4.2), q: from.q.clone() };
      paths.push({
        delay: 0,
        end: EXIT_SECONDS,
        impacts: [],
        sample(t, out) {
          const u = Math.min(1, t / EXIT_SECONDS);
          const ease = u * u * u;
          out.p.lerpVectors(from.p, to.p, ease);
          out.q.copy(from.q);
        },
      });
    }
    this.slots = Array(6).fill(null);
    this.held = Array(6).fill(false);
    this.startAnimation("exit", paths, EXIT_SECONDS);
  }

  private clear() {
    this.slots = Array(6).fill(null);
    this.held = Array(6).fill(false);
    this.glowLevel = Array(6).fill(0);
    this.place();
  }

  private startAnimation(kind: Animation["kind"], paths: (Path | null)[], end: number) {
    const firstImpact = Math.min(Infinity, ...paths.map((p) => p?.impacts[0] ?? Infinity));
    this.anim = { kind, start: performance.now(), paths, end, landed: false, firstImpact };
    if (kind === "roll") this.events.onRolling?.(true);
    this.canvas.dataset.animating = "1";
    this.invalidate();
  }

  /** End the current animation at its final poses. */
  private finish() {
    const anim = this.anim;
    if (!anim) return;
    this.anim = null;
    for (let i = 0; i < this.count; i++) this.glowLevel[i] = this.held[i] ? 1 : 0;
    this.place();
    this.canvas.dataset.animating = "0";
    if (anim.kind === "roll") {
      this.events.onRolling?.(false);
      this.events.onRollSettled?.();
    }
  }

  /** Put every die at its resting pose and draw once. */
  private place() {
    for (let i = 0; i < this.count; i++) {
      const slot = this.slots[i];
      if (!slot) {
        this.setDie(i, null, 0);
        continue;
      }
      const pose = this.display(i, this.held[i]);
      this.setDie(i, pose, this.glowLevel[i]);
    }
    this.canvas.dataset.faceUp = this.faceUp()
      .map((v) => v ?? "-")
      .join("");
    this.invalidate();
  }

  private setDie(i: number, pose: DiePose | null, glow: number) {
    const die = this.dice[i];
    const contact = this.contacts[i];
    const soft = this.softShadows[i];
    const halo = this.glows[i];
    if (!pose) {
      die.visible = contact.visible = soft.visible = halo.visible = false;
      return;
    }
    die.visible = contact.visible = soft.visible = true;
    die.position.copy(pose.p);
    die.quaternion.copy(pose.q);
    const h = Math.max(0, pose.p.y - DIE_SIZE / 2);
    // Yaw of the die, so the square footprint turns with it.
    const ax = new Vector3(1, 0, 0).applyQuaternion(pose.q);
    const yaw = Math.atan2(-ax.z, ax.x);
    contact.position.set(pose.p.x + 0.03 + h * 0.25, 0.002, pose.p.z - 0.02 - h * 0.3);
    contact.rotation.y = yaw;
    const cs = 1.12 + h * 0.5;
    contact.scale.set(cs, 1, cs);
    (contact.material as MeshBasicMaterial).opacity = 0.9 / (1 + h * 3.5);
    soft.position.set(pose.p.x + 0.14 + h * 0.32, 0.001, pose.p.z - 0.1 - h * 0.4);
    const ss = 1.9 + h * 0.7;
    soft.scale.set(ss, 1, ss);
    (soft.material as MeshBasicMaterial).opacity = 0.7 / (1 + h * 1.2);
    halo.visible = glow > 0.01;
    halo.position.set(pose.p.x, 0.003, pose.p.z);
    const gs = 1.85 + 0.15 * glow;
    halo.scale.set(gs, 1, gs);
    halo.material.opacity = 0.75 * glow;
  }

  private invalidate() {
    if (this.frame || this.lost) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    this.frame = 0;
    const anim = this.anim;
    if (anim) {
      const frozen = this.frozenAt !== null;
      const t = this.frozenAt ?? (now - anim.start) / 1000;
      const fade = Math.min(1, t / HOLD_SECONDS);
      for (let i = 0; i < this.count; i++) {
        const path = anim.paths[i];
        const target = this.held[i] ? 1 : 0;
        const glow = anim.kind === "slide" ? this.glowLevel[i] + (target - this.glowLevel[i]) * fade : target;
        if (path) {
          path.sample(Math.min(t, path.end), this.pose);
          this.setDie(i, this.pose, glow);
        } else if (anim.kind === "exit") this.setDie(i, null, 0);
        else if (this.slots[i]) this.setDie(i, this.display(i, this.held[i]), glow);
      }
      if (!anim.landed && t >= anim.firstImpact) {
        anim.landed = true;
        this.events.onLand?.();
      }
      if (t >= anim.end && !frozen) {
        this.finish();
        return;
      }
      this.render();
      if (!frozen) this.frame = requestAnimationFrame(this.tick);
      return;
    }
    this.render();
  };

  private render() {
    if (this.width < 2 || this.height < 2 || this.lost) return;
    this.renderer.render(this.scene, this.camera);
  }

  private readonly handleLost = (event: Event) => {
    event.preventDefault();
    this.lost = true;
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.finish();
    this.events.onLost?.();
  };

  private readonly handleRestored = () => {
    this.lost = false;
    this.invalidate();
  };
}

let shared: DiceScene | null = null;
let failed = false;

/** The shared scene, or null when WebGL is not available. */
export function diceScene(): DiceScene | null {
  if (shared || failed) return shared;
  try {
    shared = new DiceScene();
  } catch {
    failed = true;
  }
  return shared;
}
