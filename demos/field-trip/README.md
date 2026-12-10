# Field Trip

An open world you can walk and fly through, a city with traffic, farmland, forest, a
lake, a snowy mountain range and a sky that runs from sunset to moonlit night, drawn
without a single triangle, texture or stored map. Every pixel is computed by marching
a ray through one signed distance function. Inspired by the demoscene production
*Elevated* (Rgba & TBC, 2009) and Inigo Quilez's articles on distance fields; the world
itself is original.

Standalone Vite app; built into the site by `scripts/build-demos.mjs`. WebGL2, no
dependencies, so it also runs in Safari and on phones.

- `npm run dev` — local dev server
- `npm run build` — typecheck, unit tests, bundle
- `npm test` — unit tests (sun and moon, player movement, resolution control, shader constants)
- `node tools/shot.cjs out.png '{"pos":[0,120,-900],"yaw":0,"pitch":-5,"tod":15}'` —
  render a still in headless Chromium while the dev server runs on port 5199
  (`npx vite --port 5199`). `"agl": 2` places the camera that high above the ground.
- `node tools/ui.cjs outdir [width height [touch]]` — drive the real page: intro, start,
  walking, flying, views
- `node tools/phone.cjs out.png "scale=0.5&tod=17" [width height dpr waitMs]` — a
  screenshot of the running page on an emulated phone
- Stills take `"frames": 16` to add up shifted frames, `"sceneScale": 0.33` to raymarch
  coarser than the output, and `"step": {"pos": [0.2, 0, 0], "yaw": 1, "time": 0.033}`
  to move the camera and the clock every frame (for checking the resolve pass in motion)

Address parameters, for sharing a view or testing: `?intro=0`, `?tod=21.5` (freezes the
clock), `?pos=x,y,z`, `?yaw=`, `?pitch=`, `?mode=fly`, `?view=1`, `?quality=2`,
`?scale=0.5` (pins the resolution).

## How it is put together

Five passes, each one full-screen triangle (`src/renderer.ts`):

1. **Sky** (`shaders/skylut.frag`): single scattering of sunlight and moonlight by air,
   haze and ozone on a round planet, integrated into a 256x128 texture every frame.
   It colours the sky, the fog, the ambient light and every reflection, which is why
   they always agree.
2. **Scene** (`shaders/scene.frag` and the `.glsl` chunks): sphere tracing of
   `map(p)`, at a resolution that `src/resolution.ts` adjusts. It is steered by the
   time the graphics card really needed (the page waits for the finished frame once
   per frame), aims for 60 frames per second, and settles for 30 rather than let the
   picture get too coarse.
3. **Resolve** (`shaders/resolve.frag`): the scene pass is usually coarser than the
   screen, and its rays are shifted by a different fraction of a pixel every frame.
   This pass keeps a screen-resolution picture, moves it to where each surface is now
   (the scene pass stores the distance, and for cars the direction of travel), and
   blends the new samples in. Standing still it converges to a sharp, smooth picture;
   moving it stays close. It is what makes a phone look good at a third of its
   resolution. `?taa=0` turns it off.
4. **Post** (`shaders/post.frag`): bloom from the mip chain, exposure, filmic curve,
   dither.
5. **Query** (`shaders/query.frag`): two pixels that evaluate the same `map(p)` at the
   player's body and straight down from the head. Walking, bumping into walls and
   standing on roofs or cars all come from that, so the collision can never disagree
   with the picture.

The world (`shaders/terrain.glsl`, `city.glsl`, `cars.glsl`, `trees.glsl`):

- **Terrain** is a height function: value noise octaves, each damped where the slopes
  accumulated so far are steep (the *Elevated* recipe), on top of a hand-shaped base
  (coast, city shelf, lake, mountain range). Octaves only ever raise the ground, so a
  sample far above it stops after a few octaves with a safe upper bound.
- **City** (`src/citygen.ts`): streets traced through a tensor field at page load (radial
  centre, grid districts at different angles, streets following the shore), buildings
  along each street's frontage, houses further out. The plan reaches the shaders as
  tables: a 32 m cell grid listing nearby segments, buildings and lamps; a 2 m near-field
  texture (distance to road edge, building, lamp, and the tallest top nearby) so a ray
  step needs one lookup; and 4 m squares naming the road segments whose cars or people
  may be near. Windows, rooms behind them (interior mapping), shop fronts and road
  markings are evaluated in the shader.
- **Traffic and people** follow each road's arc length in platoons; a car's or walker's
  position is a pure function of the clock. Cars do not yet wait at junctions.
- **Speed test**: press T (or click the readout) to time the current view on the
  visitor's GPU with each feature switched off in turn (`src/speedtest.ts`).
- **Trees** stand on a jittered grid and use the ground height under the sample point,
  so one terrain evaluation serves the ground and everything growing on it. Beyond
  about 400 m they are painted onto the ground instead.
- Distance functions return a material, or 0 when the value is only a safe step
  towards something further away, so bounds never show up as surfaces or shadows.

## What is and is not simulated

Honest notes for the intro text: the geometry, lighting, shadows, reflections and the
player's collisions are all computed from the distance function, per pixel, every
frame. The sky is single scattering plus a constant fill for multiply scattered light,
not a full multiple-scattering solution. Clouds are a flat layer, not volumes. Traffic
is a closed-form schedule, not a simulation: cars never brake or turn.
