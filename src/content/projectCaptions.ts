import type { ProjectCategoryId } from '../lib/projectCategories.ts'

// Card copy and categories describe what visitors can do. The project page
// keeps its longer description and technology tags, which remain searchable.
type Card = [caption: string, category: ProjectCategoryId, ...alsoIn: ProjectCategoryId[]]
const cards: Record<string, Card> = {
  'ai-data-analytics': ['Drop in a CSV file and ask questions about the data in plain English.', 'ai-tools'],
  'am-radio': ['Move two metal plates closer together and listen as the radio tunes to a different station.', 'physics'],
  atomify: ['Watch a crack spread through a crystal, atom by atom.', 'physics'],
  'blast-wall': ['Watch a pressure wave reach a brick building. Which mortar joints will crack first?', 'physics'],
  broadside: ['Sail past whirlpools and the kraken to bring four treasures back to your secret cave.', 'games'],
  'calc-gpt': ['Teach a tiny language model to add, then see what happens when you introduce subtraction.', 'ai-tools'],
  constellation: ['Two minutes of starlight, from the family that raised you to the family you raise.', 'other'],
  'curling-simulator': ['Send a stone down the ice and sweep to guide it past your opponent’s stones.', 'physics', 'games'],
  'enigma-doublestep': ['Try the simulator and follow the build of a replica cipher machine with 3D-printed rotors.', 'hardware'],
  enigma: ['Follow a letter through the turning rotors of an Enigma machine, then try the same letter again.', 'computer-science'],
  'explore-titanic': ['Walk from the boat deck to the engine rooms on a ship rebuilt from its 1912 plans.', 'games'],
  'fem-lab': ['Draw a part, pin one edge and push on it. Where does it bend?', 'physics', 'ai-tools'],
  'field-trip': ['Fly from city streets to snowy peaks in a world drawn without a single triangle.', 'games'],
  'flow-defence': ['Build walls in a flowing river and let the current carry your enemies off course.', 'physics', 'games'],
  'flute-lab': ['Cover the holes of a virtual recorder and follow the sound waves across the room.', 'physics'],
  'fuse-axe': ['Go solo or take four friends on a journey from a burning village to the Dark Keep.', 'games'],
  'fuse-bombers': ['Circle a floating temple with your friends as the ground crumbles beneath you.', 'games'],
  'fuse-choppers': ['Hold to climb, release to drop. How long can you stay in the air as the cave closes in?', 'games'],
  'fuse-craft': ['Grow a living network across the map and race your rival to claim the richest deposits.', 'games'],
  'fuse-freight': ['Collect stray wagons, steal a few from your friends and deliver them to the dock.', 'games'],
  'fuse-riders': ['Race your friends through a neon arena. Who can dodge the glowing trails the longest?', 'games'],
  fusetown: ['Spend a week in a harbour town balancing work, studies, money and happiness.', 'games'],
  fyrlysar: ['Point your phone at the Norwegian coast to identify lighthouses in the camera view.', 'other'],
  grover: ['See how two reflections make the right answer stand out in a quantum search.', 'physics', 'computer-science'],
  'hook-havok': ['Swing from ledge to ledge with friends in a ruined cathedral lit by lanterns.', 'games'],
  'interval-trainer': ['Listen for the next note, name the interval and watch the sound waves overlap.', 'games'],
  ising: ['Turn down the temperature and watch millions of tiny magnets start to line up.', 'physics'],
  kiwi: ['Explore a three-wheeled home robot in 3D and compare three ways to give it sight.', 'hardware'],
  'kurvi-packing-loop': ['Rearrange a grocery packing line and see how many orders make it onto the trucks.', 'other'],
  'la-belle-lucie': ['Play Ingrid’s Solitaire, then see what a million simulated games reveal about your odds.', 'games'],
  lunarlander: ['Skim the rims of lunar craters and fly out over the plains of a computer-generated Moon.', 'games', 'space'],
  'matrix-multiplication-exponent': ['How fast can two matrices be multiplied? Follow the argument in 24 animated slides.', 'computer-science'],
  'particle-defence': ['Place obstacles in a maze to steer swarms of particles away from your base.', 'games', 'ai-tools'],
  'pendulum-writer': ['Type your name, release a frame of swinging pendulums and watch it trace the letters.', 'physics'],
  'quantum-molecules': ['Pull a hydrogen atom away from a water molecule and watch the electron cloud stretch.', 'physics'],
  raytracing: ['Change the maths behind a ray tracer and see where a ray meets a sphere or a ring.', 'computer-science'],
  'ripple-computer': ['Draw a digit and see if a computer made of ripples can recognise your handwriting.', 'physics', 'ai-tools'],
  'ripple-llm': ['Watch a language model generate a name one letter at a time in 24 simulated wave tanks.', 'physics', 'ai-tools'],
  rockets: ['Explore how rockets work in twelve chapters of interactive experiments, from the first push to a stable orbit.', 'physics', 'space'],
  shor: ['Take a quantum circuit apart gate by gate to see how it finds the factors of 15.', 'physics', 'computer-science'],
  'special-relativity-travel': ['Plan a trip between stars and compare how much time passes on board and back on Earth.', 'physics', 'space'],
  sunken: ['Swim through coral caves and watch the red light fade as you dive deeper.', 'games'],
  'three-lefts': ['Explore eight impossible houses where three left turns can bring you back to the start.', 'games'],
  'tidal-locking': ['Give a moon a spin and see why it ends up showing the same face to its planet.', 'physics', 'space'],
  'tube-sim': ['Strike a tube and watch a pressure wave split as it passes a hole in the side.', 'physics'],
  verdant: ['Guide roots around stones to find water and keep a tomato, cactus or Venus flytrap alive.', 'games'],
  'water-gpt': ['Ask a tiny GPT to add 23 + 45. Watch simulated water flow through the calculation.', 'physics', 'ai-tools'],
  'water-logic': ['Add two binary numbers and follow the carry as water jets collide from one bit to the next.', 'physics'],
  'water-tanks': ['See how water levels in glass tanks can add two numbers or take a square root.', 'physics'],
  'webgpu-md': ['How many atoms can your device simulate at once? Try it and measure the speed.', 'physics'],
  'why-ice-is-so-slippery': ['Follow a layer of ice, molecule by molecule, to find out why it gets slipperier with speed.', 'physics'],
  workalong: ['Answer your coding agents’ questions by voice or tap on your Mac, phone, watch or Tesla.', 'ai-tools'],
  'world-statistics': ['Pick your language and see which countries share the most words with it.', 'other'],
  yahtzee: ['Choose which dice to keep and see how many points your decision is worth on average.', 'games'],
}

export const projectCaptions: Record<string, string> = Object.fromEntries(
  Object.entries(cards).map(([slug, [caption]]) => [slug, caption]),
)

export const categoriesBySlug: Record<string, ProjectCategoryId[]> = Object.fromEntries(
  Object.entries(cards).map(([slug, [, ...categories]]) => [slug, categories]),
)
